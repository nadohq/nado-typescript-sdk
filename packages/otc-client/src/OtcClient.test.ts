import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { AxiosError } from 'axios';
import { OtcClient } from './OtcClient';
import {
  OTC_MAX_REQUEST_TIMEOUT_MS,
  OtcRequestError,
  OtcRequestErrorCode,
} from './requestError';
import { OtcResponseError, OtcResponseErrorCode } from './responseError';
import { OtcServerTakerOrderParams } from './types/clientTypes';
import { OTC_ERROR_CODES } from './types/otcErrorCodes';

interface ReceivedRequest {
  method: string | undefined;
  url: string | undefined;
  /** The `x-otc-admission` header, if the request had one. */
  admission: unknown;
  body: string | undefined;
  timeout: number | undefined;
  /** Everything the request put on the wire: URL, query, headers and body. */
  wire: string;
}

interface Reply {
  status: number;
  /** Sent as JSON unless it is a string, which is sent as it is. */
  body?: unknown;
  headers?: Record<string, string>;
}

const ORIGIN = 'https://otc.test';
const TICKET_EXPIRES_AT_MS = 1800003600000;
const TICKET = `v1.${TICKET_EXPIRES_AT_MS}.${'5e'.repeat(32)}`;
const DEAL_ID = 'deal-1';
const DIGEST = `0x${'ab'.repeat(32)}`;
const TAKER = { product_id: 2 } as OtcServerTakerOrderParams;

const SUCCESS = {
  status: 'success',
  deal_id: DEAL_ID,
  taker_digest: DIGEST,
  settlement_id: 'settlement-1',
};
const VERIFICATION_REFUSAL = {
  status: 'failure',
  error:
    'This request was not accepted. Check the status of any earlier attempt.',
  error_code: OTC_ERROR_CODES.BROWSER_VERIFICATION_REQUIRED,
  failure_source: 'otc',
  failure_stage: 'admission',
  recovery_action: 'wait',
  retryable: true,
};
const FAILED = {
  status: 'failure',
  deal_id: DEAL_ID,
  taker_digest: DIGEST,
  error: 'The price is no longer acceptable.',
  error_code: OTC_ERROR_CODES.PRICE_NOT_ACCEPTABLE,
  failure_source: 'pricer',
  failure_stage: 'maker_planning',
  recovery_action: 'sign_new_order',
  retryable: false,
};
const INVALID_REQUEST = {
  status: 'failure',
  error: 'The request body must be valid JSON.',
  error_code: OTC_ERROR_CODES.INVALID_EXECUTION_REQUEST,
  failure_source: 'taker',
  failure_stage: 'admission',
  recovery_action: 'sign_new_order',
  retryable: false,
};
const NOT_FOUND = {
  status: 'failure',
  error: 'deal_id is unknown or no longer retained',
  error_code: OTC_ERROR_CODES.EXECUTION_NOT_FOUND,
  failure_source: 'otc',
  failure_stage: 'otc_internal',
  recovery_action: 'none',
  retryable: false,
};
const IN_PROGRESS = {
  status: 'failure',
  error: 'execution is already in progress',
  error_code: OTC_ERROR_CODES.EXECUTION_IN_PROGRESS,
  failure_source: 'otc',
  failure_stage: 'otc_internal',
  recovery_action: 'wait',
  retryable: true,
  retry_after_ms: 1000,
};

let client: OtcClient;
let received: ReceivedRequest[];
/**
 * What the service does with the next requests. `hang` never answers and `drop` cuts the
 * connection; both fail the way Axios reports them, with the request attached.
 */
let reply: Reply | 'hang' | 'drop';

// The service's side of the wire. Everything before it is the client's real request pipeline.
beforeEach(() => {
  received = [];
  client = new OtcClient({ url: ORIGIN });
  // Installed as the request leaves the client, so the client's own transport choice is
  // what gets replaced.
  client.axiosInstance.interceptors.request.use((request) => {
    request.adapter = (config) => {
      received.push({
        method: config.method,
        url: config.url,
        admission: config.headers.get('x-otc-admission'),
        body: config.data as string | undefined,
        timeout: config.timeout,
        wire: JSON.stringify([
          config.url,
          config.params,
          config.headers,
          config.data,
        ]),
      });
      if (reply === 'hang') {
        throw new AxiosError(
          'timeout exceeded',
          AxiosError.ECONNABORTED,
          config,
        );
      }
      if (reply === 'drop') {
        throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
      }
      return Promise.resolve({
        status: reply.status,
        statusText: '',
        headers: reply.headers ?? {},
        config,
        data:
          typeof reply.body === 'string' || reply.body === undefined
            ? (reply.body ?? '')
            : JSON.stringify(reply.body),
      });
    };
    return request;
  });
});

// A ticket is only ever part of one request.
afterEach(() => {
  expect(JSON.stringify(client.axiosInstance.defaults)).not.toContain(TICKET);
});

/** The error `action` rejects with, which must be an `OtcResponseError`. */
async function responseErrorOf(action: Promise<unknown>) {
  const error = await action.then(
    () => undefined,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(OtcResponseError);
  return error as OtcResponseError;
}

async function expectResponseError(
  action: Promise<unknown>,
  code: OtcResponseErrorCode,
  httpStatus?: number,
) {
  const error = await responseErrorOf(action);
  expect({ code: error.code, httpStatus: error.httpStatus }).toEqual({
    code,
    httpStatus,
  });
}

/** `action` must reject with an `OtcRequestError` with this code. */
async function expectRequestError(
  action: Promise<unknown>,
  code: OtcRequestErrorCode,
) {
  const error = await action.then(
    () => undefined,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(OtcRequestError);
  expect((error as OtcRequestError).code).toBe(code);
  return error as OtcRequestError;
}

function execute(admissionTicket?: string) {
  return client.execute({
    dealId: DEAL_ID,
    taker: TAKER,
    pricerId: 'route-a',
    admissionTicket,
  });
}

function getStatus(takerDigest = DIGEST) {
  return client.getExecutionStatus({ dealId: DEAL_ID, takerDigest });
}

describe('execute', () => {
  it('posts the order once and returns the execution record', async () => {
    reply = { status: 200, body: SUCCESS };

    await expect(execute()).resolves.toEqual(SUCCESS);

    expect(received).toHaveLength(1);
    expect(received[0].method).toBe('post');
    expect(received[0].url).toBe(`${ORIGIN}/v1/executor`);
    expect(JSON.parse(received[0].body ?? '')).toEqual({
      deal_id: DEAL_ID,
      taker: TAKER,
      pricer_id: 'route-a',
    });
    expect(received[0].admission).toBeUndefined();
  });

  it('sends a ticket only as the header of that one request', async () => {
    reply = { status: 200, body: SUCCESS };
    await execute(TICKET);
    await execute();
    await getStatus();
    reply = {
      status: 200,
      body: {
        public_quotes_enabled: true,
        browser_verification_enabled: false,
        browser_verification_required: false,
        turnstile_sitekey: null,
      },
    };
    await client.getRfqStatus();

    expect(received[0].admission).toBe(TICKET);
    expect(received[0].url).toBe(`${ORIGIN}/v1/executor`);
    expect(received[0].body).not.toContain(TICKET);
    for (const later of received.slice(1)) {
      expect(later.wire).not.toContain(TICKET);
    }
    expect(received).toHaveLength(4);
  });

  it.each([
    ['a failed record', 200, FAILED],
    [
      'a record pending resolution',
      200,
      {
        ...FAILED,
        status: 'pending_resolution',
        error_code: OTC_ERROR_CODES.SETTLEMENT_OUTCOME_UNKNOWN,
        recovery_action: 'reconcile',
      },
    ],
    [
      'a record with its maker digests and a field added later',
      200,
      { ...SUCCESS, customer_maker_digests: [DIGEST], added_later: 1 },
    ],
    [
      'a failed record with a recovery action the client does not know',
      200,
      { ...FAILED, recovery_action: 'added_later' },
    ],
    [
      'a failed record with the lowest error code the service can send',
      200,
      { ...FAILED, error_code: -2147483648 },
    ],
    ['an invalid request refusal', 400, INVALID_REQUEST],
    ['an in-progress refusal', 409, IN_PROGRESS],
    [
      'an order conflict refusal',
      409,
      { ...INVALID_REQUEST, error_code: OTC_ERROR_CODES.TAKER_ORDER_CONFLICT },
    ],
    [
      'a rate limit refusal',
      429,
      {
        ...IN_PROGRESS,
        failure_stage: 'admission',
        error_code: OTC_ERROR_CODES.OTC_ADMISSION_LIMITED,
      },
    ],
    [
      'an unavailable refusal',
      503,
      { ...IN_PROGRESS, error_code: OTC_ERROR_CODES.PRICER_UNAVAILABLE },
    ],
    ['the complete browser verification refusal', 403, VERIFICATION_REFUSAL],
  ])('returns %s as the service sent it', async (_name, status, body) => {
    reply = { status, body };

    await expect(execute(TICKET)).resolves.toEqual(body);
  });

  it.each([
    ['an HTML page', 200, '<html>challenge</html>'],
    ['an empty body', 200, undefined],
    ['a JSON null', 200, null],
    [
      'a record without its digest',
      200,
      { ...SUCCESS, taker_digest: undefined },
    ],
    [
      'a record whose digest is not 32 lowercase hex bytes',
      200,
      { ...SUCCESS, taker_digest: DIGEST.toUpperCase() },
    ],
    [
      'a record with an unknown status',
      200,
      { ...SUCCESS, status: 'accepted' },
    ],
    [
      'a failed record without its error code',
      200,
      { ...FAILED, error_code: undefined },
    ],
    [
      'a success that also reports an error to reconcile',
      200,
      {
        ...SUCCESS,
        error_code: OTC_ERROR_CODES.SETTLEMENT_OUTCOME_UNKNOWN,
        recovery_action: 'reconcile',
      },
    ],
    ['a success that is also retryable', 200, { ...SUCCESS, retryable: false }],
    [
      'a failed record with a settlement',
      200,
      { ...FAILED, settlement_id: 'settlement-1' },
    ],
    [
      'a record pending resolution with a settlement',
      200,
      {
        ...FAILED,
        status: 'pending_resolution',
        settlement_id: 'settlement-1',
      },
    ],
    [
      'a record saying the deal is still in progress',
      200,
      { ...IN_PROGRESS, deal_id: DEAL_ID, taker_digest: DIGEST },
    ],
    ['a record with a retry delay', 200, { ...FAILED, retry_after_ms: 1000 }],
    [
      'a record whose maker digests are not digests',
      200,
      { ...SUCCESS, customer_maker_digests: ['0xab'] },
    ],
    [
      'an error code above the 32-bit range',
      200,
      { ...FAILED, error_code: 2147483648 },
    ],
    [
      'an error code below the 32-bit range',
      503,
      { ...IN_PROGRESS, error_code: -2147483649 },
    ],
    ['a fractional error code', 503, { ...IN_PROGRESS, error_code: 70300.5 }],
    [
      'a record with a non-numeric error code',
      200,
      { ...FAILED, status: 'pending_resolution', error_code: '70500' },
    ],
    [
      'a record claiming the verification refusal',
      200,
      { ...VERIFICATION_REFUSAL, deal_id: DEAL_ID, taker_digest: DIGEST },
    ],
    ['a 403 that is not an execution response', 403, { error: 'forbidden' }],
    [
      'a 403 with another execution error',
      403,
      { ...VERIFICATION_REFUSAL, error_code: OTC_ERROR_CODES.UNKNOWN },
    ],
    [
      'a verification refusal from another stage',
      403,
      { ...VERIFICATION_REFUSAL, failure_stage: 'otc_internal' },
    ],
    [
      'a verification refusal from another source',
      403,
      { ...VERIFICATION_REFUSAL, failure_source: 'taker' },
    ],
    [
      'a verification refusal with another recovery action',
      403,
      { ...VERIFICATION_REFUSAL, recovery_action: 'sign_new_order' },
    ],
    [
      'a verification refusal that is not retryable',
      403,
      { ...VERIFICATION_REFUSAL, retryable: false },
    ],
    [
      'a verification refusal without its diagnostics',
      403,
      {
        status: 'failure',
        error: VERIFICATION_REFUSAL.error,
        error_code: VERIFICATION_REFUSAL.error_code,
      },
    ],
    [
      "a verification refusal with another deal's record fields",
      403,
      { ...VERIFICATION_REFUSAL, deal_id: 'deal-2', taker_digest: DIGEST },
    ],
    [
      'a verification refusal with an empty message',
      403,
      { ...VERIFICATION_REFUSAL, error: '' },
    ],
    [
      'a verification refusal with another message',
      403,
      { ...VERIFICATION_REFUSAL, error: 'Sign a new order.' },
    ],
    [
      'a verification refusal with a settlement',
      403,
      { ...VERIFICATION_REFUSAL, settlement_id: 'settlement-1' },
    ],
    [
      'a verification refusal with a retry delay',
      403,
      { ...VERIFICATION_REFUSAL, retry_after_ms: 1000 },
    ],
    [
      'a verification refusal with a field added later',
      403,
      { ...VERIFICATION_REFUSAL, added_later: 1 },
    ],
    [
      'a verification refusal under another HTTP status',
      503,
      VERIFICATION_REFUSAL,
    ],
    ['a refusal under HTTP 201', 201, INVALID_REQUEST],
    ['a refusal under HTTP 500', 500, INVALID_REQUEST],
    ['a not-found refusal, which only a status read gets', 404, NOT_FOUND],
    ['an in-progress refusal under another HTTP status', 503, IN_PROGRESS],
    [
      'a refusal with record identifiers',
      503,
      {
        ...IN_PROGRESS,
        error_code: OTC_ERROR_CODES.PRICER_UNAVAILABLE,
        deal_id: DEAL_ID,
        taker_digest: DIGEST,
      },
    ],
    [
      'a refusal with a settlement',
      409,
      { ...IN_PROGRESS, settlement_id: 'settlement-1' },
    ],
    [
      'a refusal that is not a failure',
      409,
      { ...IN_PROGRESS, status: 'success' },
    ],
    [
      'a refusal without its message',
      409,
      { ...IN_PROGRESS, error: undefined },
    ],
    ['a negative retry delay', 409, { ...IN_PROGRESS, retry_after_ms: -1 }],
    ['a non-boolean retryable', 409, { ...IN_PROGRESS, retryable: 'true' }],
    [
      'a non-string recovery action',
      409,
      { ...IN_PROGRESS, recovery_action: 1 },
    ],
  ])(
    'refuses %s as malformed, without resending',
    async (_name, status, body) => {
      reply = { status, body };

      await expectResponseError(execute(TICKET), 'malformed_response', status);
      expect(received).toHaveLength(1);
    },
  );

  it.each([
    ['an empty ticket', ''],
    ['a ticket of another version', TICKET.replace('v1.', 'v2.')],
    ['a ticket with a padded expiration', TICKET.replace('v1.', 'v1.0')],
    ['a ticket with a short MAC', TICKET.slice(0, -1)],
    ['a ticket with an uppercase MAC', TICKET.toUpperCase().replace('V', 'v')],
    ['a ticket with a line break', `${TICKET}\r\nx-injected: 1`],
  ])(
    'sends nothing for %s, and keeps it out of the error',
    async (_name, ticket) => {
      const error = await expectRequestError(
        execute(ticket),
        'invalid_admission_ticket',
      );

      expect(received).toHaveLength(0);
      expect(
        [error.message, JSON.stringify(error)].join(' ').includes(TICKET),
      ).toBe(false);
    },
  );

  it('refuses a record for another deal', async () => {
    reply = { status: 200, body: { ...SUCCESS, deal_id: 'deal-2' } };

    await expectResponseError(execute(), 'execution_mismatch', 200);
  });

  it('holds the record to the deal that was sent, not to params changed since', async () => {
    const params = { dealId: DEAL_ID, taker: TAKER };
    reply = { status: 200, body: { ...SUCCESS, deal_id: 'deal-2' } };

    const pending = client.execute(params);
    params.dealId = 'deal-2';

    await expectResponseError(pending, 'execution_mismatch', 200);
    expect(JSON.parse(received[0].body ?? '')).toMatchObject({
      deal_id: DEAL_ID,
    });
  });

  it.each([
    ['one byte', 'a', true],
    ['128 bytes', 'a'.repeat(128), true],
    ['128 bytes of multi-byte characters', 'é'.repeat(64), true],
    ['an empty deal ID', '', false],
    ['129 bytes', 'a'.repeat(129), false],
    ['129 bytes in 127 characters', `${'a'.repeat(126)}€`, false],
  ])(
    'reads a matching record keyed by %s only if the service could hold it',
    async (_name, dealId, isPossible) => {
      const record = { ...SUCCESS, deal_id: dealId };
      reply = { status: 200, body: record };
      const executed = client.execute({ dealId, taker: TAKER });
      const read = client.getExecutionStatus({ dealId, takerDigest: DIGEST });

      if (isPossible) {
        await expect(executed).resolves.toEqual(record);
        await expect(read).resolves.toEqual(record);
        return;
      }
      await expectResponseError(executed, 'malformed_response', 200);
      await expectResponseError(read, 'malformed_response', 200);
    },
  );

  it('still returns the refusal of a request with no deal ID', async () => {
    reply = { status: 400, body: INVALID_REQUEST };

    await expect(client.execute({ dealId: '', taker: TAKER })).resolves.toEqual(
      INVALID_REQUEST,
    );
  });

  it('reports a dropped connection without the request, and does not resend', async () => {
    reply = 'drop';

    const error = await responseErrorOf(execute(TICKET));

    expect(error.code).toBe('transport');
    expect(error.httpStatus).toBeUndefined();
    expect(
      [error.message, error.stack, JSON.stringify(error), ...Object.keys(error)]
        .join(' ')
        .includes(TICKET),
    ).toBe(false);
    expect(error).not.toHaveProperty('config');
    expect(error).not.toHaveProperty('request');
    expect(error.cause).toBeUndefined();
    expect(received).toHaveLength(1);
  });

  it('gives up after timeoutMs without resending', async () => {
    reply = 'hang';

    await expectResponseError(
      client.execute({ dealId: DEAL_ID, taker: TAKER, timeoutMs: 50 }),
      'timeout',
    );
    expect(received[0].timeout).toBe(50);
    expect(received).toHaveLength(1);
  });
});

describe('timeoutMs', () => {
  const timeouts = [
    0,
    -1,
    1.5,
    NaN,
    Infinity,
    OTC_MAX_REQUEST_TIMEOUT_MS + 1,
    '50' as unknown as number,
  ];

  // Axios would read 0 as no deadline at all
  it.each(timeouts)(
    'sends no request with a timeout of %p',
    async (timeoutMs) => {
      reply = 'hang';
      for (const send of [
        () => client.execute({ dealId: DEAL_ID, taker: TAKER, timeoutMs }),
        () =>
          client.getExecutionStatus({
            dealId: DEAL_ID,
            takerDigest: DIGEST,
            timeoutMs,
          }),
        () => client.getRfqStatus({ timeoutMs }),
        () => client.getAdmission({ token: 'token', timeoutMs }),
      ]) {
        await expectRequestError(send(), 'invalid_timeout');
      }
      expect(received).toHaveLength(0);
    },
  );

  it('accepts the longest timeout', async () => {
    reply = 'hang';

    await expectResponseError(
      client.getRfqStatus({ timeoutMs: OTC_MAX_REQUEST_TIMEOUT_MS }),
      'timeout',
    );
    expect(received[0].timeout).toBe(OTC_MAX_REQUEST_TIMEOUT_MS);
  });
});

describe('getExecutionStatus', () => {
  it('posts the deal and its digest, with no ticket, and returns the record', async () => {
    reply = { status: 200, body: SUCCESS };

    await expect(
      getStatus(DIGEST.toUpperCase().replace('0X', '0x')),
    ).resolves.toEqual(SUCCESS);

    expect(received[0].url).toBe(`${ORIGIN}/v1/executor/status`);
    expect(JSON.parse(received[0].body ?? '')).toEqual({
      deal_id: DEAL_ID,
      taker_digest: DIGEST.toUpperCase().replace('0X', '0x'),
    });
    expect(received[0].admission).toBeUndefined();
  });

  it.each([
    ['a not-found refusal', 404, NOT_FOUND],
    ['an in-progress refusal, which has no digest', 409, IN_PROGRESS],
    ['an invalid request refusal', 400, INVALID_REQUEST],
    [
      'a rate limit refusal',
      429,
      {
        ...IN_PROGRESS,
        failure_stage: 'admission',
        error_code: OTC_ERROR_CODES.OTC_ADMISSION_LIMITED,
      },
    ],
  ])('returns %s as the service sent it', async (_name, status, body) => {
    reply = { status, body };

    await expect(getStatus()).resolves.toEqual(body);
  });

  it('refuses a record for another digest', async () => {
    reply = {
      status: 200,
      body: { ...SUCCESS, taker_digest: `0x${'cd'.repeat(32)}` },
    };

    await expectResponseError(getStatus(), 'execution_mismatch', 200);
  });

  it('holds the record to the deal and digest that were sent, not to params changed since', async () => {
    const otherDigest = `0x${'cd'.repeat(32)}`;
    const params = { dealId: DEAL_ID, takerDigest: DIGEST };
    reply = {
      status: 200,
      body: { ...SUCCESS, deal_id: 'deal-2', taker_digest: otherDigest },
    };

    const pending = client.getExecutionStatus(params);
    params.dealId = 'deal-2';
    params.takerDigest = otherDigest;

    await expectResponseError(pending, 'execution_mismatch', 200);
    expect(JSON.parse(received[0].body ?? '')).toEqual({
      deal_id: DEAL_ID,
      taker_digest: DIGEST,
    });
  });

  it.each([
    ['no digest', undefined],
    ['a null digest', null],
    ['a numeric digest', 7],
    ['a digest with an uppercase prefix', `0X${'AB'.repeat(32)}`],
    ['a digest without its prefix', 'ab'.repeat(32)],
  ])('matches no record to a read sent with %s', async (_name, takerDigest) => {
    reply = { status: 200, body: SUCCESS };

    await expectResponseError(
      client.getExecutionStatus({
        dealId: DEAL_ID,
        takerDigest: takerDigest as unknown as string,
      }),
      'execution_mismatch',
      200,
    );
  });

  it('never reads a browser verification refusal: a status read has no gate', async () => {
    reply = { status: 403, body: VERIFICATION_REFUSAL };

    await expectResponseError(getStatus(), 'malformed_response', 403);
  });

  it.each([
    ['an HTML page', 502, '<html>bad gateway</html>'],
    [
      'a rate limit that is not an execution response',
      429,
      { error: 'rate_limited' },
    ],
    ['a 404 with another error code', 404, INVALID_REQUEST],
    ['a not-found refusal under another HTTP status', 400, NOT_FOUND],
    [
      'a 409 that is not a deal in progress',
      409,
      { ...INVALID_REQUEST, error_code: OTC_ERROR_CODES.DEAL_ID_CONFLICT },
    ],
    [
      'a not-found refusal with record identifiers',
      404,
      { ...NOT_FOUND, deal_id: DEAL_ID, taker_digest: DIGEST },
    ],
  ])('refuses %s as a failed read', async (_name, status, body) => {
    reply = { status, body };

    await expectResponseError(getStatus(), 'malformed_response', status);
  });

  it('gives up after timeoutMs', async () => {
    reply = 'hang';

    await expectResponseError(
      client.getExecutionStatus({
        dealId: DEAL_ID,
        takerDigest: DIGEST,
        timeoutMs: 50,
      }),
      'timeout',
    );
    expect(received[0].timeout).toBe(50);
  });
});

describe('getRfqStatus', () => {
  const OFF = {
    public_quotes_enabled: true,
    browser_verification_enabled: false,
    browser_verification_required: false,
    turnstile_sitekey: null,
  };
  const REQUIRED = {
    public_quotes_enabled: false,
    browser_verification_enabled: true,
    browser_verification_required: true,
    turnstile_sitekey: '0x4AAAAAAA-sitekey',
  };
  const EXEMPT = { ...OFF, browser_verification_enabled: true };

  it.each([
    ['verification off', OFF],
    ['verification required', REQUIRED],
    ['an exempt client', EXEMPT],
  ])('reads %s', async (_name, body) => {
    reply = { status: 200, body: { ...body, added_later: 1 } };

    await expect(client.getRfqStatus()).resolves.toEqual(body);
  });

  it.each([
    ['a body without the verification fields', { public_quotes_enabled: true }],
    ['required without a sitekey', { ...REQUIRED, turnstile_sitekey: null }],
    ['required with an empty sitekey', { ...REQUIRED, turnstile_sitekey: '' }],
    ['a sitekey when not required', { ...OFF, turnstile_sitekey: 'sitekey' }],
    ['a missing sitekey field', { ...OFF, turnstile_sitekey: undefined }],
    [
      'required while the switch is off',
      { ...REQUIRED, browser_verification_enabled: false },
    ],
    ['a non-boolean switch', { ...OFF, browser_verification_enabled: 'false' }],
    ['an HTML page', '<html></html>'],
    ['a JSON null', null],
  ])('refuses %s as malformed', async (_name, body) => {
    reply = { status: 200, body };

    await expectResponseError(client.getRfqStatus(), 'malformed_response', 200);
  });

  it.each([429, 503])(
    'refuses HTTP %d rather than reading it as off',
    async (status) => {
      reply = { status, body: { ...OFF, error: 'rate_limited' } };

      await expectResponseError(
        client.getRfqStatus(),
        'unexpected_status',
        status,
      );
    },
  );

  it('gives up after timeoutMs', async () => {
    reply = 'hang';

    await expectResponseError(
      client.getRfqStatus({ timeoutMs: 50 }),
      'timeout',
    );
    expect(received[0].timeout).toBe(50);
  });
});

describe('getAdmission', () => {
  const TOKEN = 'turnstile-token-marker';

  it('exchanges the token for a ticket', async () => {
    reply = {
      status: 200,
      body: { ticket: TICKET, expires_at_ms: TICKET_EXPIRES_AT_MS },
    };

    await expect(client.getAdmission({ token: TOKEN })).resolves.toEqual({
      status: 'admitted',
      ticket: TICKET,
      expiresAtMs: TICKET_EXPIRES_AT_MS,
    });

    expect(received).toHaveLength(1);
    expect(received[0].url).toBe(`${ORIGIN}/v1/admission`);
    expect(JSON.parse(received[0].body ?? '')).toEqual({ token: TOKEN });
  });

  it('refuses a ticket that comes with an error', async () => {
    reply = {
      status: 200,
      body: {
        ticket: TICKET,
        expires_at_ms: TICKET_EXPIRES_AT_MS,
        error: 'verification_failed',
      },
    };

    const error = await responseErrorOf(client.getAdmission({ token: TOKEN }));

    expect({ code: error.code, httpStatus: error.httpStatus }).toEqual({
      code: 'malformed_response',
      httpStatus: 200,
    });
    expect(JSON.stringify(error)).not.toContain(TICKET);
  });

  it.each([
    ['a ticket', { ticket: TICKET }],
    ['an expiration', { expires_at_ms: TICKET_EXPIRES_AT_MS }],
  ])('refuses a rejection that comes with %s', async (_name, issued) => {
    reply = { status: 403, body: { error: 'verification_failed', ...issued } };

    const error = await responseErrorOf(client.getAdmission({ token: TOKEN }));

    expect({ code: error.code, httpStatus: error.httpStatus }).toEqual({
      code: 'malformed_response',
      httpStatus: 403,
    });
    expect(JSON.stringify(error)).not.toContain(TICKET);
  });

  it('reads 204 as no ticket needed', async () => {
    reply = { status: 204 };

    await expect(client.getAdmission({ token: TOKEN })).resolves.toEqual({
      status: 'not_required',
    });
  });

  it.each([
    [400, 'invalid_request'],
    [403, 'verification_failed'],
    [429, 'rate_limited'],
    [503, 'verification_unavailable'],
  ] as const)('reads HTTP %d %s as a rejection', async (status, error) => {
    reply = { status, body: { error } };

    await expect(client.getAdmission({ token: TOKEN })).resolves.toEqual({
      status: 'rejected',
      error,
    });
    expect(received).toHaveLength(1);
  });

  it('reads Retry-After as milliseconds', async () => {
    reply = {
      status: 429,
      body: { error: 'rate_limited' },
      headers: { 'retry-after': '7' },
    };

    await expect(client.getAdmission({ token: TOKEN })).resolves.toEqual({
      status: 'rejected',
      error: 'rate_limited',
      retryAfterMs: 7000,
    });
  });

  it.each([
    ['is not whole seconds', 'Wed, 21 Oct 2026 07:28:00 GMT'],
    ['overflows to infinity', '9'.repeat(400)],
    ['is not a safe number of milliseconds', '9007199254740992'],
  ])('ignores a Retry-After that %s', async (_name, retryAfter) => {
    reply = {
      status: 429,
      body: { error: 'rate_limited' },
      headers: { 'retry-after': retryAfter },
    };

    await expect(client.getAdmission({ token: TOKEN })).resolves.toEqual({
      status: 'rejected',
      error: 'rate_limited',
    });
  });

  it.each([
    ['a ticket without its expiry', { ticket: TICKET }],
    ['an empty ticket', { ticket: '', expires_at_ms: TICKET_EXPIRES_AT_MS }],
    [
      'a string expiry',
      { ticket: TICKET, expires_at_ms: String(TICKET_EXPIRES_AT_MS) },
    ],
    ['a negative expiry', { ticket: TICKET, expires_at_ms: -1 }],
    ['something that is not a ticket', { ticket: 'invalid', expires_at_ms: 0 }],
    [
      'an expiry other than the one in the ticket',
      { ticket: TICKET, expires_at_ms: TICKET_EXPIRES_AT_MS + 1 },
    ],
    [
      'a ticket that never expires',
      { ticket: `v1.0.${'5e'.repeat(32)}`, expires_at_ms: 0 },
    ],
    [
      'a ticket expiring past any safe time',
      {
        ticket: `v1.9007199254740993.${'5e'.repeat(32)}`,
        expires_at_ms: 9007199254740992,
      },
    ],
    ['an HTML page', '<html></html>'],
  ])('refuses %s as malformed', async (_name, body) => {
    reply = { status: 200, body };

    await expectResponseError(
      client.getAdmission({ token: TOKEN }),
      'malformed_response',
      200,
    );
  });

  it.each([
    ['a denied address', 403, { error: 'forbidden' }],
    ['a service that is not ready', 503, { error: 'service_unavailable' }],
    ['an error under the wrong status', 400, { error: 'verification_failed' }],
    ['an undocumented status', 500, { error: 'internal_error' }],
    ['a gateway page', 502, '<html></html>'],
  ])(
    'does not read %s as an admission outcome',
    async (_name, status, body) => {
      reply = { status, body };

      await expectResponseError(
        client.getAdmission({ token: TOKEN }),
        'unexpected_status',
        status,
      );
    },
  );

  it('reports a dropped connection without the token', async () => {
    reply = 'drop';

    const error = await responseErrorOf(client.getAdmission({ token: TOKEN }));

    expect(error.code).toBe('transport');
    expect(
      [error.message, error.stack, JSON.stringify(error)].join(' '),
    ).not.toContain(TOKEN);
  });

  it('gives up after timeoutMs', async () => {
    reply = 'hang';

    await expectResponseError(
      client.getAdmission({ token: TOKEN, timeoutMs: 50 }),
      'timeout',
    );
    expect(received[0].timeout).toBe(50);
  });
});
