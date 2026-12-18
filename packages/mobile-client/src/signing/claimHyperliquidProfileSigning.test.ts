import { describe, expect, it, jest } from '@jest/globals';
import {
  getNadoEIP712Domain,
  getNadoEIP712PrimaryType,
  getNadoEIP712Types,
} from '@nadohq/shared';
import {
  createWalletClient,
  hashTypedData,
  Hex,
  http,
  recoverTypedDataAddress,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { foundry } from 'viem/chains';
import { buildSignedMobileRequest } from './buildSignedMobileRequest';
import { canonicalizeMobileInner } from './canonicalize';
import { MOBILE_EIP712_METHOD_BY_TYPE } from './eip712MethodByType';
import { getMobilePayloadHash } from './payloadHash';
import { MobileSignedInnerByType, MobileSignedRequest } from './types';

interface ClaimHyperliquidProfileSigningFixture {
  chain_id: number;
  endpoint: Hex;
  signer: Hex;
  vectors: {
    method: string;
    payload_hash: Hex;
    authentication_digest: Hex;
    request: MobileSignedRequest<
      MobileSignedInnerByType<'claim_hyperliquid_profile'>
    >;
  }[];
}

// Backend origin/develop: mobile/tests/fixtures/claim-hyperliquid-profile-signing.json, signed by disposable wallet 2.
const fixture = jest.requireActual<ClaimHyperliquidProfileSigningFixture>(
  './fixtures/claim-hyperliquid-profile-signing.json',
);
const [vector] = fixture.vectors;
const owner = privateKeyToAccount(`0x${'0'.repeat(63)}2`);
const inner: MobileSignedInnerByType<'claim_hyperliquid_profile'> = {
  type: 'claim_hyperliquid_profile',
};

describe('claim_hyperliquid_profile signing', () => {
  it('matches the backend payload hash, method, authentication digest and signer', async () => {
    const canonical = canonicalizeMobileInner(inner);
    const payloadHash = getMobilePayloadHash(canonical);
    expect(payloadHash).toBe(vector.payload_hash);
    expect(MOBILE_EIP712_METHOD_BY_TYPE[canonical.type]).toBe(vector.method);
    const typedData = {
      domain: getNadoEIP712Domain(fixture.endpoint, fixture.chain_id),
      types: getNadoEIP712Types('nado_authentication'),
      primaryType: getNadoEIP712PrimaryType('nado_authentication'),
      message: {
        method: vector.method,
        sender: vector.request.sender,
        payloadHash,
        nonce: BigInt(vector.request.nonce),
      },
    };
    expect(hashTypedData(typedData)).toBe(vector.authentication_digest);
    expect(
      (
        await recoverTypedDataAddress({
          ...typedData,
          signature: vector.request.signature,
        })
      ).toLowerCase(),
    ).toBe(fixture.signer.toLowerCase());
  });

  it('builds exactly the backend signed request', async () => {
    const request = await buildSignedMobileRequest({
      walletClient: createWalletClient({
        account: owner,
        chain: foundry,
        transport: http(),
      }),
      subaccountOwner: owner.address,
      subaccountName: 'default',
      chainId: fixture.chain_id,
      verifyingAddr: fixture.endpoint,
      nonce: BigInt(vector.request.nonce),
      inner,
    });
    expect(request).toEqual(vector.request);
  });
});
