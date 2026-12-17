import { describe, expect, it } from '@jest/globals';
import {
  Subaccount,
  subaccountToHex,
  WalletNotProvidedError,
} from '@nadohq/shared';
import { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { createWalletClient, http, zeroAddress } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { ink } from 'viem/chains';
import { MobileClient } from './MobileClient';
import { buildSignedMobileRequest } from './signing';
import {
  MOBILE_ERROR_CODES,
  MobileLoginSession,
  MobileLoginSessionOpts,
  MobileServerAuthTokenPairResponse,
  MobileServerFailureError,
  MobileServerFailureResponse,
  MobileServerSubmitTipResponse,
} from './types';
import {
  getMobileLoginSessionCoversSubaccount,
  isMobileDeadLoginSessionError,
} from './utils';

const owner = privateKeyToAccount(
  '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b786907',
);
const walletClient = createWalletClient({
  account: owner,
  chain: ink,
  transport: http(),
});
const subaccount: Subaccount = {
  subaccountOwner: owner.address,
  subaccountName: 'default',
};
const sender = subaccountToHex(subaccount);
const auth = {
  ...subaccount,
  chainId: ink.id,
  verifyingAddr: '0x0000000000000000000000000000000000000001',
} as const;
const url = 'https://mobile.example/mobile/v1';

function tokenPair(n: number): MobileServerAuthTokenPairResponse {
  return {
    status: 'success',
    access_token: `access-${n}`,
    token_type: 'Bearer',
    expires_in: 900,
    access_token_expires_at_ms: 1_000 + n,
    refresh_token: `refresh-${n}`,
    refresh_token_expires_at_ms: 2_000 + n,
    session: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      wallet: owner.address.toLowerCase() as `0x${string}`,
      scope: 'wallet',
      subaccount: null,
      signer: owner.address.toLowerCase() as `0x${string}`,
      signer_kind: 'owner',
      chain_id: ink.id,
      created_at_ms: 1,
      last_refreshed_at_ms: 1,
      expires_at_ms: 2_000 + n,
    },
  };
}

function storedSession(n: number): MobileLoginSession {
  return {
    accessToken: `access-${n}`,
    accessTokenExpiresAtMs: 1_000 + n,
    refreshToken: `refresh-${n}`,
    refreshTokenExpiresAtMs: 2_000 + n,
    session: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      wallet: owner.address.toLowerCase() as `0x${string}`,
      scope: 'wallet',
      subaccount: null,
      signer: owner.address.toLowerCase() as `0x${string}`,
      signerKind: 'owner',
      chainId: ink.id,
      createdAtMs: 1,
      lastRefreshedAtMs: 1,
      expiresAtMs: 2_000 + n,
    },
  };
}

function upperHex(hex: `0x${string}`): `0x${string}` {
  return `0x${hex.slice(2).toUpperCase()}`;
}

function subaccountSession(bound: `0x${string}`): MobileLoginSession {
  const stored = storedSession(1);
  return {
    ...stored,
    session: { ...stored.session, scope: 'subaccount', subaccount: bound },
  };
}

function failure(errorCode: number): MobileServerFailureResponse {
  return {
    status: 'failure',
    error: 'mock',
    error_code: errorCode,
    request_type: 'auth_refresh',
  };
}

/** The app side of a Login Session: keeps it in memory and refreshes it through the client, as an app would. */
class MemoryLoginSession implements MobileLoginSessionOpts {
  client: MobileClient | undefined;
  refreshCount = 0;

  constructor(public value: MobileLoginSession | undefined) {}

  getSession = () => this.value;

  refreshSession = async () => {
    this.refreshCount += 1;
    if (!this.client || !this.value) {
      return;
    }
    try {
      this.value = await this.client.refreshAuth(this.value.refreshToken);
    } catch (error) {
      if (isMobileDeadLoginSessionError(error)) {
        this.value = undefined;
      }
      throw error;
    }
  };
}

interface SentRequest {
  url: string | undefined;
  authorization: unknown;
  data: unknown;
}

type Route = (request: SentRequest) => { status: number; data: unknown };

/**
 * Mocks the transport: each request is recorded and answered by `route`. The first `holdFirst` requests
 * are answered only once all of them were sent, so they overlap.
 */
function mockClient(
  opts: Partial<ConstructorParameters<typeof MobileClient>[0]>,
  route: Route,
  holdFirst = 0,
) {
  const client = new MobileClient({ url, ...opts });
  if (opts.loginSession instanceof MemoryLoginSession) {
    opts.loginSession.client = client;
  }
  const sent: SentRequest[] = [];
  const held: (() => void)[] = [];
  client.axiosInstance.defaults.adapter = async (
    config: InternalAxiosRequestConfig,
  ) => {
    const request = {
      url: config.url?.slice(url.length),
      authorization: config.headers.get('Authorization'),
      data: config.data as unknown,
    };
    sent.push(request);
    if (sent.length <= holdFirst) {
      await new Promise<void>((resolve) => {
        held.push(resolve);
        if (held.length === holdFirst) {
          held.forEach((release) => release());
        }
      });
    }
    const { status, data } = route(request);
    return { data, status, statusText: 'mock', headers: {}, config };
  };
  return { client, sent };
}

const submitTipResponse: MobileServerSubmitTipResponse & {
  status: 'success';
} = {
  status: 'success',
  tip_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  tip_status: 'sending',
  version: '1',
  submitted_at_ms: 1,
  gateway: { status: 'accepted', error_code: null, error_name: null },
  processing_reason: null,
};

describe('[mobile-client]: login sessions', () => {
  it('sends signed operations with the Bearer token instead of a signature', async () => {
    const { client, sent } = mockClient(
      { loginSession: new MemoryLoginSession(storedSession(1)) },
      ({ url }) =>
        url === '/query'
          ? {
              status: 200,
              data: {
                status: 'success',
                creator_rate_bps: 1000,
                creator_rate_source: 'default',
                creator_rate_label: null,
                creator_rate_ends_at_ms: null,
                claimable_x18: '0',
                lifetime_x18: '0',
              },
            }
          : { status: 200, data: { status: 'success' } },
    );

    await client.setBio({ ...auth, bio: 'hello' });
    await client.getCreatorEarningsSummary(auth);

    expect(sent).toEqual([
      {
        url: '/execute',
        authorization: 'Bearer access-1',
        data: JSON.stringify({ type: 'set_bio', bio: 'hello', sender }),
      },
      {
        url: '/query',
        authorization: 'Bearer access-1',
        data: JSON.stringify({ type: 'creator_earnings_summary', sender }),
      },
    ]);
  });

  it.each([
    ['no Login Session option', undefined],
    ['no session', new MemoryLoginSession(undefined)],
  ])('keeps the EIP-712 signed body with %s', async (_, loginSession) => {
    const { client, sent } = mockClient({ walletClient, loginSession }, () => ({
      status: 200,
      data: { status: 'success' },
    }));
    const nonce = 1_800_000_000_000n << 20n;

    await client.setBio({ ...auth, nonce, bio: 'hello' });

    const expected = await buildSignedMobileRequest({
      ...auth,
      nonce,
      walletClient,
      inner: { type: 'set_bio', bio: 'hello' },
    });
    expect(sent).toEqual([
      {
        url: '/execute',
        authorization: undefined,
        data: JSON.stringify(expected),
      },
    ]);
  });

  it('refreshes once on 6903 and resends the same submit_tip body with the new token', async () => {
    const appSession = new MemoryLoginSession(storedSession(1));
    const { client, sent } = mockClient(
      { loginSession: appSession },
      ({ url, authorization }) => {
        if (url === '/auth/refresh') {
          return { status: 200, data: tokenPair(2) };
        }
        return authorization === 'Bearer access-1'
          ? { status: 401, data: failure(6903) }
          : { status: 200, data: submitTipResponse };
      },
    );

    await client.submitTip({
      ...auth,
      recipientSubaccount: { ...subaccount, subaccountName: 'other' },
      backgroundId: 'default',
      visibility: 'private',
      withdrawal: {
        sender,
        productId: 0,
        amount: '1000000',
        nonce: '1',
        sendTo: zeroAddress,
        appendix: 0,
      },
      withdrawalSignature: `0x${'11'.repeat(65)}`,
      maxFeeX18: 0,
    });

    expect(sent.map(({ url, authorization }) => [url, authorization])).toEqual([
      ['/execute', 'Bearer access-1'],
      ['/auth/refresh', undefined],
      ['/execute', 'Bearer access-2'],
    ]);
    expect(sent[1].data).toBe(JSON.stringify({ refresh_token: 'refresh-1' }));
    expect(sent[2].data).toBe(sent[0].data);
    expect(appSession.value).toEqual(storedSession(2));
  });

  it.each([
    MOBILE_ERROR_CODES.AUTH_INVALID_TOKEN,
    MOBILE_ERROR_CODES.AUTH_SESSION_REVOKED,
    MOBILE_ERROR_CODES.AUTH_SESSION_EXPIRED,
  ])(
    'refreshes once and resends when a request itself fails with %i',
    async (errorCode) => {
      const appSession = new MemoryLoginSession(storedSession(1));
      const { client, sent } = mockClient(
        { walletClient, loginSession: appSession },
        ({ url, authorization }) => {
          if (url === '/auth/refresh') {
            return { status: 200, data: tokenPair(2) };
          }
          return authorization === 'Bearer access-1'
            ? { status: 401, data: failure(errorCode) }
            : { status: 200, data: { status: 'success' } };
        },
      );

      await client.setBio({ ...auth, bio: 'hello' });

      expect(
        sent.map(({ url, authorization }) => [url, authorization]),
      ).toEqual([
        ['/execute', 'Bearer access-1'],
        ['/auth/refresh', undefined],
        ['/execute', 'Bearer access-2'],
      ]);
      expect(appSession.value).toEqual(storedSession(2));
    },
  );

  it.each([
    MOBILE_ERROR_CODES.AUTH_INVALID_TOKEN,
    MOBILE_ERROR_CODES.AUTH_SESSION_REVOKED,
    MOBILE_ERROR_CODES.AUTH_SESSION_EXPIRED,
  ])(
    'neither retries nor signs when the refresh fails with %i',
    async (errorCode) => {
      const appSession = new MemoryLoginSession(storedSession(1));
      const { client, sent } = mockClient(
        { walletClient, loginSession: appSession },
        ({ url }) =>
          url === '/auth/refresh'
            ? { status: 401, data: failure(errorCode) }
            : { status: 401, data: failure(6903) },
      );

      const error = await client
        .setBio({ ...auth, bio: 'hello' })
        .catch((e: unknown) => e);

      expect(isMobileDeadLoginSessionError(error)).toBe(true);
      expect((error as MobileServerFailureError).errorCode).toBe(errorCode);
      expect(sent.map(({ url }) => url)).toEqual(['/execute', '/auth/refresh']);
      expect(appSession.value).toBeUndefined();
    },
  );

  it('keeps the tokens and does not retry when the refresh is unavailable', async () => {
    const appSession = new MemoryLoginSession(storedSession(1));
    const { client, sent } = mockClient(
      { walletClient, loginSession: appSession },
      ({ url }) =>
        url === '/auth/refresh'
          ? {
              status: 503,
              data: failure(MOBILE_ERROR_CODES.SERVICE_UNAVAILABLE),
            }
          : { status: 401, data: failure(6903) },
    );

    await expect(client.setBio({ ...auth, bio: 'hello' })).rejects.toThrow(
      MobileServerFailureError,
    );
    expect(sent.map(({ url }) => url)).toEqual(['/execute', '/auth/refresh']);
    expect(appSession.value).toEqual(storedSession(1));
  });

  it('drops the request from a transport error, so the tokens cannot be logged', async () => {
    const appSession = new MemoryLoginSession(storedSession(1));
    const client = new MobileClient({
      url,
      walletClient,
      loginSession: appSession,
    });
    appSession.client = client;
    client.axiosInstance.defaults.adapter = (
      config: InternalAxiosRequestConfig,
    ) => {
      if (config.url?.endsWith('/auth/refresh')) {
        return Promise.reject(
          new AxiosError('Network Error', AxiosError.ERR_NETWORK, config),
        );
      }
      return Promise.resolve({
        data: failure(6903),
        status: 401,
        statusText: 'mock',
        headers: {},
        config,
      });
    };

    const error: unknown = await client
      .setBio({ ...auth, bio: 'hello' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AxiosError);
    expect(error).toHaveProperty('message', 'Network Error');
    expect(error).toHaveProperty('code', AxiosError.ERR_NETWORK);
    expect(error).not.toHaveProperty('config');
    expect(error).not.toHaveProperty('request');
    expect(appSession.value).toEqual(storedSession(1));
  });

  it('throws the refused response without resending when the refresh leaves the token unchanged', async () => {
    const appSession = new MemoryLoginSession(storedSession(1));
    appSession.refreshSession = () => {
      appSession.refreshCount += 1;
      return Promise.resolve();
    };
    const { client, sent } = mockClient({ loginSession: appSession }, () => ({
      status: 401,
      data: failure(6903),
    }));

    const error = await client
      .setBio({ ...auth, bio: 'hello' })
      .catch((e: unknown) => e);

    expect((error as MobileServerFailureError).errorCode).toBe(6903);
    expect(appSession.refreshCount).toBe(1);
    expect(sent.map(({ url }) => url)).toEqual(['/execute']);
  });

  it('does not resend with a session that replaced the refused one', async () => {
    const replacement = subaccountSession(sender);
    const appSession = new MemoryLoginSession(storedSession(1));
    appSession.refreshSession = () => {
      appSession.value = {
        ...replacement,
        accessToken: 'access-other',
        session: { ...replacement.session, id: 'other-session' },
      };
      return Promise.resolve();
    };
    const { client, sent } = mockClient({ loginSession: appSession }, () => ({
      status: 401,
      data: failure(6903),
    }));

    await expect(client.setBio({ ...auth, bio: 'hello' })).rejects.toThrow(
      MobileServerFailureError,
    );
    expect(sent.map(({ authorization }) => authorization)).toEqual([
      'Bearer access-1',
    ]);
  });

  it('keeps `this` when the app implements the options as a class', async () => {
    class AppSession {
      client: MobileClient | undefined;
      private session = storedSession(1);

      getSession() {
        return this.session;
      }

      async refreshSession() {
        if (!this.client) {
          return;
        }
        this.session = await this.client.refreshAuth(this.session.refreshToken);
      }
    }
    const appSession = new AppSession();
    const mock = mockClient(
      { loginSession: appSession },
      ({ url, authorization }) => {
        if (url === '/auth/refresh') {
          return { status: 200, data: tokenPair(2) };
        }
        return authorization === 'Bearer access-1'
          ? { status: 401, data: failure(6903) }
          : { status: 200, data: { status: 'success' } };
      },
    );
    appSession.client = mock.client;

    await mock.client.setBio({ ...auth, bio: 'hello' });

    expect(mock.sent.map(({ authorization }) => authorization)).toEqual([
      'Bearer access-1',
      undefined,
      'Bearer access-2',
    ]);
  });

  it('throws the refused response when the app gives no refreshSession', async () => {
    const { client, sent } = mockClient(
      { loginSession: { getSession: () => storedSession(1) } },
      () => ({ status: 401, data: failure(6903) }),
    );

    await expect(client.setBio({ ...auth, bio: 'hello' })).rejects.toThrow(
      MobileServerFailureError,
    );
    expect(sent.map(({ url }) => url)).toEqual(['/execute']);
  });

  it('throws before any request when the chosen signer is missing', async () => {
    const { client, sent } = mockClient({ walletClient }, () => ({
      status: 200,
      data: { status: 'success' },
    }));

    await expect(
      client.login({
        domain: 'purps.app',
        uri: 'https://purps.app',
        scope: 'subaccount',
        signer: 'linkedSigner',
        ...subaccount,
      }),
    ).rejects.toThrow(WalletNotProvidedError);
    expect(sent).toEqual([]);
  });

  it('signs a request for a subaccount the session does not cover', async () => {
    const { client, sent } = mockClient(
      {
        walletClient,
        loginSession: new MemoryLoginSession(subaccountSession(sender)),
      },
      () => ({ status: 200, data: { status: 'success' } }),
    );
    const nonce = 1_800_000_000_000n << 20n;
    const other = { ...auth, subaccountName: 'other', nonce };

    await client.setBio({ ...other, bio: 'hello' });

    const expected = await buildSignedMobileRequest({
      ...other,
      walletClient,
      inner: { type: 'set_bio', bio: 'hello' },
    });
    expect(sent).toEqual([
      {
        url: '/execute',
        authorization: undefined,
        data: JSON.stringify(expected),
      },
    ]);
  });
});

describe('[mobile-client]: getMobileLoginSessionCoversSubaccount', () => {
  const walletSession = storedSession(1).session;
  const isolated = {
    subaccountOwner: owner.address,
    subaccountName: '\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000iso',
  };

  it.each([
    [
      'a wallet session covers its default subaccount in upper case',
      walletSession,
      {
        ...subaccount,
        subaccountOwner: upperHex(owner.address),
      },
      true,
    ],
    [
      'a wallet session covers another subaccount of its wallet',
      walletSession,
      { ...subaccount, subaccountName: 'other' },
      true,
    ],
    [
      'a wallet session does not cover an isolated subaccount',
      walletSession,
      isolated,
      false,
    ],
    [
      'a wallet session does not cover another wallet',
      walletSession,
      { ...subaccount, subaccountOwner: zeroAddress },
      false,
    ],
    [
      'a subaccount session covers its bound subaccount in upper case',
      subaccountSession(upperHex(sender)).session,
      subaccount,
      true,
    ],
    [
      'a subaccount session does not cover another subaccount',
      subaccountSession(sender).session,
      { ...subaccount, subaccountName: 'other' },
      false,
    ],
  ] as const)('%s', (_, session, target, expected) => {
    expect(getMobileLoginSessionCoversSubaccount(session, target)).toBe(
      expected,
    );
  });
});
