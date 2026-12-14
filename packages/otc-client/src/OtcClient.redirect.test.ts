/// <reference types="node" />
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { createServer, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { OtcClient } from './OtcClient';
import { OtcResponseError } from './responseError';
import { OtcServerTakerOrderParams } from './types/clientTypes';
import { OTC_ERROR_CODES } from './types/otcErrorCodes';

const TAKER = { product_id: 2 } as OtcServerTakerOrderParams;
const TICKET_EXPIRES_AT_MS = 1800003600000;
const TICKET = `v1.${TICKET_EXPIRES_AT_MS}.${'5e'.repeat(32)}`;
/** What the redirect target would answer: each a response the client accepts as final. */
const REDIRECTED_REPLIES: Record<string, unknown> = {
  '/redirected/v1/executor': {
    status: 'failure',
    error:
      'This request was not accepted. Check the status of any earlier attempt.',
    error_code: OTC_ERROR_CODES.BROWSER_VERIFICATION_REQUIRED,
    failure_source: 'otc',
    failure_stage: 'admission',
    recovery_action: 'wait',
    retryable: true,
  },
  '/redirected/v1/admission': {
    ticket: TICKET,
    expires_at_ms: TICKET_EXPIRES_AT_MS,
  },
};
const REDIRECTED_STATUS: Record<string, number> = {
  '/redirected/v1/executor': 403,
  '/redirected/v1/admission': 200,
};

let server: Server;
let origin: string;
let redirectStatus: number;
/** Every request that reached the loopback service, in order. */
let posts: string[];

// A real service on loopback: the client's whole transport runs, redirect handling included.
beforeEach(async () => {
  posts = [];
  server = createServer((request, response) => {
    const path = request.url ?? '';
    posts.push(`${request.method} ${path}`);
    request.resume();
    request.on('end', () => {
      const redirected = REDIRECTED_REPLIES[path];
      if (redirected) {
        response.writeHead(REDIRECTED_STATUS[path], {
          'content-type': 'application/json',
        });
        response.end(JSON.stringify(redirected));
        return;
      }
      response.writeHead(redirectStatus, { location: `/redirected${path}` });
      response.end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

async function responseErrorOf(action: Promise<unknown>) {
  const error = await action.then(
    () => undefined,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(OtcResponseError);
  return error as OtcResponseError;
}

describe.each(['http', 'fetch'])(
  'a redirect over the %s adapter',
  (adapter) => {
    let client: OtcClient;

    beforeEach(() => {
      client = new OtcClient({ url: origin });
      client.axiosInstance.interceptors.request.use((request) => {
        request.adapter = adapter;
        return request;
      });
    });

    it.each([307, 308])(
      'does not send the order again after HTTP %d',
      async (status) => {
        redirectStatus = status;

        const error = await responseErrorOf(
          client.execute({ dealId: 'deal-1', taker: TAKER }),
        );

        expect(error.code).toBe('malformed_response');
        expect(posts).toEqual(['POST /v1/executor']);
      },
    );

    it.each([307, 308])(
      'does not send the verification token again after HTTP %d',
      async (status) => {
        redirectStatus = status;

        const error = await responseErrorOf(
          client.getAdmission({ token: 'turnstile-token' }),
        );

        expect(error.code).toBe('unexpected_status');
        expect(posts).toEqual(['POST /v1/admission']);
      },
    );
  },
);

describe('a redirect where XHR exists', () => {
  const globals = globalThis as { XMLHttpRequest?: unknown };
  let xhrRequests: number;
  let client: OtcClient;

  // Axios prefers XHR wherever the runtime has one when it loads, and XHR follows a redirect
  // by itself. So the client is loaded again, into a runtime that has one.
  beforeEach(async () => {
    xhrRequests = 0;
    globals.XMLHttpRequest = class {
      constructor() {
        xhrRequests += 1;
        throw new Error('XHR is not a transport for this client');
      }
    };
    jest.resetModules();
    const reloaded = await import('./OtcClient');
    client = new reloaded.OtcClient({ url: origin });
  });

  afterEach(() => {
    delete globals.XMLHttpRequest;
    jest.resetModules();
  });

  it('sends the order once, and not over XHR', async () => {
    redirectStatus = 307;

    await expect(
      client.execute({ dealId: 'deal-1', taker: TAKER }),
    ).rejects.toMatchObject({ code: 'malformed_response', httpStatus: 307 });

    expect(posts).toEqual(['POST /v1/executor']);
    expect(xhrRequests).toBe(0);
  });

  it('sends the verification token once, and not over XHR', async () => {
    redirectStatus = 307;

    await expect(
      client.getAdmission({ token: 'turnstile-token' }),
    ).rejects.toMatchObject({ code: 'unexpected_status', httpStatus: 307 });

    expect(posts).toEqual(['POST /v1/admission']);
    expect(xhrRequests).toBe(0);
  });
});
