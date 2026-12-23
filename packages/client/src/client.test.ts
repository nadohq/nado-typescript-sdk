import { describe, expect, it } from '@jest/globals';
import { getDefaultRecvTime, getRecvTimeFromOrderNonce } from '@nadohq/shared';
import { createPublicClient, createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { inkSepolia } from 'viem/chains';
import { createNadoClient } from './createNadoClient';

const NOW_TIME_MILLIS = 1_700_000_000_000;

describe('NadoClient', () => {
  it('keeps getNowTimeMillis after setWalletClient', async () => {
    const account = privateKeyToAccount(
      '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b786907',
    );
    const client = createNadoClient(
      { chainEnv: 'inkTestnet', getNowTimeMillis: () => NOW_TIME_MILLIS },
      {
        publicClient: createPublicClient({
          transport: http('http://localhost'),
        }),
      },
    );

    client.setWalletClient(
      createWalletClient({ account, chain: inkSepolia, transport: http() }),
    );

    // Passing a signature skips signing, so only the nonce default runs
    const { orderParams } =
      await client.context.engineClient.payloadBuilder.buildPlaceOrderPayload({
        productId: 2,
        chainId: inkSepolia.id,
        verifyingAddr: '0x0000000000000000000000000000000000000001',
        signature: '0x',
        order: {
          subaccountOwner: account.address,
          subaccountName: 'default',
          expiration: 0,
          price: 1,
          amount: 1,
          appendix: 0,
        },
      });

    expect(getRecvTimeFromOrderNonce(orderParams.nonce)).toBe(
      getDefaultRecvTime(NOW_TIME_MILLIS),
    );
  });
});
