import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { ink } from 'viem/chains';
import { MobileClient } from './MobileClient';
import { MOBILE_NONCE_DEFAULT_WINDOW_MS } from './signing';

const NOW_TIME_MILLIS = 1_700_000_000_000;

function mockSignedClient(getNowTimeMillis?: () => number) {
  const account = privateKeyToAccount(
    '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b786907',
  );
  const client = new MobileClient({
    url: 'https://mobile.example/mobile/v1',
    walletClient: createWalletClient({
      account,
      chain: ink,
      transport: http(),
    }),
    getNowTimeMillis,
  });
  const post = jest
    .spyOn(client.axiosInstance, 'post')
    .mockResolvedValue({ data: { status: 'success' }, status: 200 });
  const params = {
    subaccountOwner: account.address,
    subaccountName: 'default',
    chainId: ink.id,
    verifyingAddr: '0x0000000000000000000000000000000000000001',
    bio: 'gm',
  } as const;

  return { client, post, params };
}

function getSentDeadlineMillis(
  post: ReturnType<typeof mockSignedClient>['post'],
) {
  const body = post.mock.calls[0][1] as { nonce: string };
  // The low six digits are random, the rest is the receive deadline
  return Number(BigInt(body.nonce) / 1_000_000n);
}

describe('MobileClient default nonce', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('uses getNowTimeMillis for the receive deadline', async () => {
    const { client, post, params } = mockSignedClient(() => NOW_TIME_MILLIS);

    await client.setBio(params);

    expect(getSentDeadlineMillis(post)).toBe(
      NOW_TIME_MILLIS + MOBILE_NONCE_DEFAULT_WINDOW_MS,
    );
  });

  it('falls back to Date.now() without getNowTimeMillis', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW_TIME_MILLIS + 5_000);
    const { client, post, params } = mockSignedClient();

    await client.setBio(params);

    expect(getSentDeadlineMillis(post)).toBe(
      NOW_TIME_MILLIS + 5_000 + MOBILE_NONCE_DEFAULT_WINDOW_MS,
    );
  });

  it('keeps a nonce passed by the caller', async () => {
    const { client, post, params } = mockSignedClient(() => NOW_TIME_MILLIS);

    await client.setBio({ ...params, nonce: 42_000_001n });

    expect(getSentDeadlineMillis(post)).toBe(42);
  });
});
