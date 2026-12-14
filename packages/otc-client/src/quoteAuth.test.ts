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
  OTC_QUOTE_AUTH_TTL_MS,
  OtcQuoteAuthError,
  validateOtcAuthChallenge,
} from './quoteAuth';
import {
  OtcQuoteAuthMessageParams,
  OtcQuoteAuthSigner,
  OtcSignQuoteAuthParams,
} from './types/clientTypes';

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
const PUBLIC_WALLET = '0xfffffffffffffffffffffffffffffffffffffffe';
const ZERO_OWNER = `0x${'00'.repeat(20)}`;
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

  it.each([
    ['an absent selector', undefined],
    ['an unknown selector', 'owner'],
  ])('refuses %s without invoking either signer', async (_name, selector) => {
    jest.spyOn(Date, 'now').mockReturnValue(OPENED_AT_MS);
    const walletSign = jest.spyOn(fixtureSigner, 'signTypedData');
    const linkedSign = jest.spyOn(ownerWallet, 'signTypedData');
    const client = new OtcClient({
      url: 'https://otc.invalid',
      walletClient: fixtureSigner,
      linkedSignerWalletClient: ownerWallet,
    });

    await expect(
      client.signQuoteAuth(
        signParams({ signer: selector as OtcQuoteAuthSigner }),
      ),
    ).rejects.toMatchObject({ code: 'invalid_signer' });
    expect(walletSign).not.toHaveBeenCalled();
    expect(linkedSign).not.toHaveBeenCalled();
  });

  it.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1, '1'])(
    'refuses request ID %p before signing',
    async (id) => {
      jest.spyOn(Date, 'now').mockReturnValue(OPENED_AT_MS);
      const sign = jest.spyOn(fixtureSigner, 'signTypedData');
      const client = new OtcClient({
        url: 'https://otc.invalid',
        linkedSignerWalletClient: fixtureSigner,
      });

      await expect(
        client.signQuoteAuth(signParams({ id: id as number })),
      ).rejects.toMatchObject({ code: 'invalid_request_id' });
      expect(sign).not.toHaveBeenCalled();
    },
  );

  it('refuses a malformed expected signer address', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(OPENED_AT_MS);
    const sign = jest.spyOn(fixtureSigner, 'signTypedData');
    const client = new OtcClient({
      url: 'https://otc.invalid',
      linkedSignerWalletClient: fixtureSigner,
    });

    await expect(
      client.signQuoteAuth(
        signParams({ signerAddress: fixture.signer.slice(0, -1) }),
      ),
    ).rejects.toMatchObject({ code: 'signer_mismatch' });
    expect(sign).not.toHaveBeenCalled();
  });

  it.each([
    ['the zero owner', ZERO_OWNER],
    ['the public quote wallet', PUBLIC_WALLET],
    ['a 19-byte owner', OWNER.slice(0, -2)],
    ['a non-hex owner', 'vitalik.eth'],
  ])('refuses %s before signing', async (_name, subaccountOwner) => {
    jest.spyOn(Date, 'now').mockReturnValue(OPENED_AT_MS);
    const sign = jest.spyOn(fixtureSigner, 'signTypedData');
    const client = new OtcClient({
      url: 'https://otc.invalid',
      linkedSignerWalletClient: fixtureSigner,
    });

    await expect(
      client.signQuoteAuth(signParams({ subaccountOwner })),
    ).rejects.toMatchObject({ code: 'invalid_sender' });
    expect(sign).not.toHaveBeenCalled();
  });

  it('refuses a signature the service would not accept', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(OPENED_AT_MS);
    // A contract wallet's wrapped signature is longer than 65 bytes
    jest
      .spyOn(fixtureSigner, 'signTypedData')
      .mockResolvedValue(`${fixture.signature}00`);
    const client = new OtcClient({
      url: 'https://otc.invalid',
      linkedSignerWalletClient: fixtureSigner,
    });

    await expect(client.signQuoteAuth(signParams())).rejects.toMatchObject({
      code: 'invalid_signature',
    });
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
  it('returns the challenge', () => {
    expect(validateOtcAuthChallenge(challenge, OPENED_AT_MS)).toEqual(
      challenge,
    );
  });

  it.each([
    ['null', null],
    ['a string', JSON.stringify(challenge)],
    ['another frame type', { ...challenge, type: 'quote_batch' }],
    ['a missing nonce', { type: challenge.type, expiration: 1 }],
    ['a server-supplied extra field', { ...challenge, domain: 'x' }],
    ['a 63-digit nonce', { ...challenge, nonce: challenge.nonce.slice(0, -1) }],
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

  it('accepts the one-hour lifetime within the clock skew either way', () => {
    const early = OPENED_AT_MS - OTC_QUOTE_AUTH_CLOCK_SKEW_MS;
    const late = OPENED_AT_MS + OTC_QUOTE_AUTH_CLOCK_SKEW_MS;
    expect(validateOtcAuthChallenge(challenge, early)).toEqual(challenge);
    expect(validateOtcAuthChallenge(challenge, late)).toEqual(challenge);
  });

  it.each([
    ['ahead', OPENED_AT_MS - OTC_QUOTE_AUTH_CLOCK_SKEW_MS - 1],
    ['behind', OPENED_AT_MS + OTC_QUOTE_AUTH_CLOCK_SKEW_MS + 1],
  ])('rejects a lifetime 1 ms past the skew %s', (_name, nowMs) => {
    expectAuthError(
      () => validateOtcAuthChallenge(challenge, nowMs),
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

describe('buildOtcQuoteAuthMessage refusals', () => {
  const params: OtcQuoteAuthMessageParams = {
    id: 3,
    ...fixture.message,
    signature: fixture.signature,
  };
  const rs = fixture.signature.slice(0, -2);

  it.each(['00', '01', '1b', '1c'])('accepts recovery value 0x%s', (v) => {
    const signature = `${rs}${v}` as Hex;
    expect(buildOtcQuoteAuthMessage({ ...params, signature }).signature).toBe(
      signature,
    );
  });

  it.each([
    ['a 64-byte signature', rs, 'invalid_signature'],
    ['a 66-byte signature', `${fixture.signature}00`, 'invalid_signature'],
    ['recovery value 2', `${rs}02`, 'invalid_signature'],
    ['recovery value 29', `${rs}1d`, 'invalid_signature'],
    ['a non-hex signature', `0x${'zz'.repeat(65)}`, 'invalid_signature'],
  ] as const)('rejects %s', (_name, signature, code) => {
    expectAuthError(
      () =>
        buildOtcQuoteAuthMessage({ ...params, signature: signature as Hex }),
      code,
    );
  });

  it.each([
    [
      'a 63-digit sender',
      { sender: params.sender.slice(0, -1) },
      'invalid_sender',
    ],
    [
      'a zero-owner sender',
      { sender: `0x${'00'.repeat(32)}` },
      'invalid_sender',
    ],
    [
      'a public-wallet sender',
      { sender: `${PUBLIC_WALLET}${'00'.repeat(12)}` },
      'invalid_sender',
    ],
    [
      'a 63-digit nonce',
      { nonce: params.nonce.slice(0, -1) },
      'invalid_challenge',
    ],
    [
      'a string expiration',
      { expiration: '1800003600000' },
      'invalid_challenge',
    ],
    ['a negative expiration', { expiration: -1 }, 'invalid_challenge'],
    ['a fractional expiration', { expiration: 1.5 }, 'invalid_challenge'],
    ['a negative ID', { id: -1 }, 'invalid_request_id'],
    ['a fractional ID', { id: 1.5 }, 'invalid_request_id'],
    ['a NaN ID', { id: Number.NaN }, 'invalid_request_id'],
    [
      'an ID past the safe integers',
      { id: Number.MAX_SAFE_INTEGER + 1 },
      'invalid_request_id',
    ],
  ] as const)('rejects %s', (_name, override, code) => {
    expectAuthError(
      () =>
        buildOtcQuoteAuthMessage({
          ...params,
          ...(override as Partial<OtcQuoteAuthMessageParams>),
        }),
      code,
    );
  });
});

describe('buildOtcRfqWsUrl', () => {
  const url = 'wss://otc.test.nado-backend.xyz/v1/rfqs/ws';

  it('sets the mode and keeps the builder', () => {
    expect(buildOtcRfqWsUrl({ url, authMode: 'typed', builderId: 7 })).toBe(
      `${url}?auth=typed&builder_id=7`,
    );
  });

  it('omits an absent or zero builder', () => {
    expect(buildOtcRfqWsUrl({ url, authMode: 'public' })).toBe(
      `${url}?auth=public`,
    );
    expect(buildOtcRfqWsUrl({ url, authMode: 'public', builderId: 0 })).toBe(
      `${url}?auth=public`,
    );
  });

  it('accepts the largest u16 builder', () => {
    expect(buildOtcRfqWsUrl({ url, authMode: 'typed', builderId: 65535 })).toBe(
      `${url}?auth=typed&builder_id=65535`,
    );
  });

  it.each([-1, 65536, 1.5, Number.NaN, '7'])(
    'rejects builder %p',
    (builderId) => {
      expectAuthError(
        () =>
          buildOtcRfqWsUrl({
            url,
            authMode: 'typed',
            builderId: builderId as number,
          }),
        'invalid_builder_id',
      );
    },
  );

  it.each([
    ['an existing query', `${url}?builder_id=7`, 'typed'],
    ['a fragment', `${url}#x`, 'typed'],
    ['an unknown mode', url, 'cookie'],
  ])('rejects %s', (_name, input, authMode) => {
    expectAuthError(
      () => buildOtcRfqWsUrl({ url: input, authMode: authMode as 'typed' }),
      'invalid_ws_url',
    );
  });
});
