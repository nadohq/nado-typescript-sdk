import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { WalletClientWithAccount } from '@nadohq/shared';
import {
  createWalletClient,
  hashTypedData,
  Hex,
  http,
  keccak256,
  recoverTypedDataAddress,
  stringToHex,
} from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { foundry } from 'viem/chains';
import { OtcClient } from './OtcClient';
import {
  buildOtcQuoteAuthMessage,
  buildOtcRfqWsUrl,
  getOtcQuoteAuthTypedData,
  OTC_QUOTE_AUTH_CLOCK_SKEW_MS,
  OTC_QUOTE_AUTH_SIGN_IN_WINDOW_MS,
  OTC_QUOTE_AUTH_TTL_MS,
  OtcQuoteAuthError,
  validateOtcAuthChallenge,
} from './quoteAuth';
import { OtcSignQuoteAuthParams } from './types/clientTypes';

// Same bytes as the OTC service's otc/tests/fixtures/quote-auth-golden.json. The signer is a
// delegated key, distinct from the sender's owner.
interface QuoteAuthFixture {
  domain: {
    name: string;
    version: string;
    chainId: number;
    verifyingContract: Hex;
  };
  primaryType: string;
  types: Record<string, { name: string; type: string }[]>;
  message: { sender: Hex; nonce: Hex; expiration: number };
  digest: Hex;
  signature: Hex;
  signer: Hex;
}
const fixture = jest.requireActual<QuoteAuthFixture>(
  './fixtures/quote-auth-golden.json',
);

const OWNER = '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266';
const OPENED_AT_MS = fixture.message.expiration - OTC_QUOTE_AUTH_TTL_MS;
const challenge = {
  type: 'auth_challenge',
  nonce: fixture.message.nonce,
  expiration: fixture.message.expiration,
};

function createTestWalletClient(privateKey: Hex): WalletClientWithAccount {
  return createWalletClient({
    account: privateKeyToAccount(privateKey),
    chain: foundry,
    transport: http(),
  });
}

const fixtureSigner = createTestWalletClient(
  keccak256(stringToHex('Nado OTC quote auth test vector 1')),
);
const ownerWallet = createTestWalletClient(generatePrivateKey());

function signParams(
  overrides: Partial<OtcSignQuoteAuthParams> = {},
): OtcSignQuoteAuthParams {
  return {
    id: 1,
    challenge,
    chainId: fixture.domain.chainId,
    subaccountOwner: OWNER,
    subaccountName: 'default',
    signer: 'linkedSigner',
    signerAddress: fixture.signer,
    ...overrides,
  };
}

function expectAuthError(fn: () => unknown, code: OtcQuoteAuthError['code']) {
  expect(fn).toThrow(OtcQuoteAuthError);
  expect(fn).toThrow(expect.objectContaining({ code }));
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('getOtcQuoteAuthTypedData', () => {
  const typedData = getOtcQuoteAuthTypedData({
    chainId: fixture.domain.chainId,
    ...fixture.message,
  });

  it('matches the shared domain, type and digest', () => {
    expect(typedData.domain).toEqual(fixture.domain);
    expect(typedData.types).toEqual(fixture.types);
    expect(typedData.primaryType).toBe(fixture.primaryType);
    expect(hashTypedData(typedData)).toBe(fixture.digest);
  });

  it('recovers the shared signature to the delegated signer', async () => {
    const recovered = await recoverTypedDataAddress({
      ...typedData,
      signature: fixture.signature,
    });
    expect(recovered.toLowerCase()).toBe(fixture.signer);
  });

  it('binds the digest to the chain', () => {
    const otherChain = getOtcQuoteAuthTypedData({
      chainId: fixture.domain.chainId + 1,
      ...fixture.message,
    });
    expect(hashTypedData(otherChain)).not.toBe(fixture.digest);
  });
});

describe('OtcClient.signQuoteAuth', () => {
  it('signs the shared vector with the linked signer', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(OPENED_AT_MS);
    const client = new OtcClient({
      url: 'https://otc.invalid',
      walletClient: ownerWallet,
      linkedSignerWalletClient: fixtureSigner,
    });

    await expect(client.signQuoteAuth(signParams({ id: 7 }))).resolves.toEqual({
      method: 'authenticate',
      id: 7,
      tx: fixture.message,
      signature: fixture.signature,
    });
  });

  it('signs with the wallet only when the caller names it', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(OPENED_AT_MS);
    const client = new OtcClient({
      url: 'https://otc.invalid',
      walletClient: fixtureSigner,
    });

    const message = await client.signQuoteAuth(
      signParams({ signer: 'wallet' }),
    );
    expect(message.signature).toBe(fixture.signature);
  });

  it('refuses a removed linked signer without touching the wallet', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(OPENED_AT_MS);
    const walletSign = jest.spyOn(ownerWallet, 'signTypedData');
    const client = new OtcClient({
      url: 'https://otc.invalid',
      walletClient: ownerWallet,
      linkedSignerWalletClient: fixtureSigner,
    });
    client.setLinkedSigner(null);

    await expect(client.signQuoteAuth(signParams())).rejects.toMatchObject({
      code: 'signer_unavailable',
    });
    expect(walletSign).not.toHaveBeenCalled();
  });

  it('refuses a signer other than the expected address', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(OPENED_AT_MS);
    const replacedSign = jest.spyOn(ownerWallet, 'signTypedData');
    const client = new OtcClient({
      url: 'https://otc.invalid',
      linkedSignerWalletClient: fixtureSigner,
    });
    client.setLinkedSigner(ownerWallet);

    await expect(client.signQuoteAuth(signParams())).rejects.toMatchObject({
      code: 'signer_mismatch',
    });
    expect(replacedSign).not.toHaveBeenCalled();
  });

  it('refuses a bad challenge before signing', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(OPENED_AT_MS);
    const sign = jest.spyOn(fixtureSigner, 'signTypedData');
    const client = new OtcClient({
      url: 'https://otc.invalid',
      linkedSignerWalletClient: fixtureSigner,
    });

    await expect(
      client.signQuoteAuth(
        signParams({
          challenge: {
            ...challenge,
            expiration: challenge.expiration + 24 * OTC_QUOTE_AUTH_TTL_MS,
          },
        }),
      ),
    ).rejects.toMatchObject({ code: 'challenge_expiration_out_of_range' });
    expect(sign).not.toHaveBeenCalled();
  });
});

describe('validateOtcAuthChallenge', () => {
  it('returns only the challenge fields', () => {
    expect(
      validateOtcAuthChallenge({ ...challenge, domain: 'x' }, OPENED_AT_MS),
    ).toEqual(challenge);
  });

  it.each([
    ['null', null],
    ['a string', JSON.stringify(challenge)],
    ['another frame type', { ...challenge, type: 'quote_batch' }],
    ['a missing nonce', { type: challenge.type, expiration: 1 }],
    ['a 31-byte nonce', { ...challenge, nonce: challenge.nonce.slice(0, -2) }],
    ['a 33-byte nonce', { ...challenge, nonce: `${challenge.nonce}00` }],
    ['an unprefixed nonce', { ...challenge, nonce: challenge.nonce.slice(2) }],
    ['a non-hex nonce', { ...challenge, nonce: `0x${'zz'.repeat(32)}` }],
    ['a string expiration', { ...challenge, expiration: '1800003600000' }],
    ['a fractional expiration', { ...challenge, expiration: 1800003600000.5 }],
    [
      'an unsafe expiration',
      { ...challenge, expiration: Number.MAX_SAFE_INTEGER + 1 },
    ],
  ])('rejects %s', (_name, input) => {
    expectAuthError(
      () => validateOtcAuthChallenge(input, OPENED_AT_MS),
      'invalid_challenge',
    );
  });

  it('accepts the lifetime up to the clock skew ahead', () => {
    const nowMs = OPENED_AT_MS - OTC_QUOTE_AUTH_CLOCK_SKEW_MS;
    expect(validateOtcAuthChallenge(challenge, nowMs)).toEqual(challenge);
    expectAuthError(
      () => validateOtcAuthChallenge(challenge, nowMs - 1),
      'challenge_expiration_out_of_range',
    );
  });

  it('accepts a challenge until the sign-in window and clock skew have passed', () => {
    const nowMs =
      OPENED_AT_MS +
      OTC_QUOTE_AUTH_SIGN_IN_WINDOW_MS +
      OTC_QUOTE_AUTH_CLOCK_SKEW_MS;
    expect(validateOtcAuthChallenge(challenge, nowMs)).toEqual(challenge);
    expectAuthError(
      () => validateOtcAuthChallenge(challenge, nowMs + 1),
      'challenge_expiration_out_of_range',
    );
  });
});

describe('buildOtcQuoteAuthMessage', () => {
  it('keeps the expiration numeric and the signed fields under tx', () => {
    expect(
      buildOtcQuoteAuthMessage({
        id: 3,
        ...fixture.message,
        signature: fixture.signature,
      }),
    ).toEqual({
      method: 'authenticate',
      id: 3,
      tx: fixture.message,
      signature: fixture.signature,
    });
  });
});

describe('buildOtcRfqWsUrl', () => {
  const url = 'wss://otc.test.nado-backend.xyz/v1/rfqs/ws';

  it('sets the mode and keeps the builder', () => {
    expect(buildOtcRfqWsUrl({ url, authMode: 'typed', builderId: 7 })).toBe(
      `${url}?auth=typed&builder_id=7`,
    );
  });

  it('omits an absent builder', () => {
    expect(buildOtcRfqWsUrl({ url, authMode: 'public' })).toBe(
      `${url}?auth=public`,
    );
  });
});
