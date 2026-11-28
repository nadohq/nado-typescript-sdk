import {
  CHAIN_ENV_TO_CHAIN,
  createNadoClient,
  SendTipParams,
  WalletNotProvidedError,
} from '@nadohq/client';
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { createPublicClient, http, zeroAddress } from 'viem';
import { TEST_TIMEOUTS } from '../utils/testConstants';

void describe(
  '[client]: Tip submission preparation',
  { timeout: TEST_TIMEOUTS.DEFAULT },
  () => {
    let client: ReturnType<typeof createNadoClient>;

    before(() => {
      const chain = CHAIN_ENV_TO_CHAIN.inkMainnet;
      client = createNadoClient(
        { chainEnv: 'inkMainnet' },
        {
          // No wallet is configured, so this production probe cannot sign a withdrawal.
          publicClient: createPublicClient({
            transport: http(chain.rpcUrls.default.http[0]),
          }),
        },
      );
    });

    void test('requires the owner wallet for a recipient with a production DDA', async () => {
      const params: SendTipParams = {
        subaccountOwner: '0x1111111111111111111111111111111111111111',
        subaccountName: 'default',
        chainId: CHAIN_ENV_TO_CHAIN.inkMainnet.id,
        verifyingAddr: client.context.contractAddresses.endpoint,
        recipientSubaccount: {
          subaccountOwner: '0x2222222222222222222222222222222222222222',
          subaccountName: 'default',
        },
        amount: '5000000',
        backgroundId: 'tip-plain',
        visibility: 'private',
        maxFeeX18: '0',
      };
      const { address: recipientDda } =
        await client.context.indexerClient.getSubaccountDDA({
          subaccount: params.recipientSubaccount,
        });
      assert.match(recipientDda, /^0x[0-9a-fA-F]{40}$/);
      assert.notEqual(recipientDda, zeroAddress);
      await assert.rejects(client.spot.sendTip(params), WalletNotProvidedError);
    });
  },
);
