import {
  CHAIN_ENV_TO_CHAIN,
  createNadoClient,
  WalletNotProvidedError,
} from '@nadohq/client';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  createPublicClient,
  createWalletClient,
  http,
  isAddress,
  zeroAddress,
} from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { asRecord } from '../utils/asRecord';
import { TEST_TIMEOUTS } from '../utils/testConstants';

void describe(
  '[mobile-client]: send Tip owner signing',
  { timeout: TEST_TIMEOUTS.DEFAULT },
  () => {
    void test('requires an Engine owner wallet even when a linked signer is configured', async () => {
      const chain = CHAIN_ENV_TO_CHAIN.inkMainnet;
      const client = createNadoClient(
        { chainEnv: 'inkMainnet' },
        {
          publicClient: createPublicClient({
            transport: http(chain.rpcUrls.default.http[0]),
          }),
        },
      );
      const linkedAccount = privateKeyToAccount(generatePrivateKey());
      const recipientAccount = privateKeyToAccount(generatePrivateKey());
      client.setLinkedSigner(
        createWalletClient({
          account: linkedAccount,
          chain,
          transport: http(),
        }),
      );
      const { engineClient, indexerClient, mobileClient } = client.context;
      assert.equal(mobileClient.opts.engineClient, engineClient);
      assert.equal(mobileClient.opts.indexerClient, indexerClient);
      assert.equal(engineClient.opts.walletClient, undefined);
      assert.equal(mobileClient.opts.walletClient, undefined);
      assert.equal(
        engineClient.opts.linkedSignerWalletClient?.account.address,
        linkedAccount.address,
      );
      assert.equal(
        mobileClient.opts.linkedSignerWalletClient?.account.address,
        linkedAccount.address,
      );

      let ddaReads = 0;
      let nonceReads = 0;
      let mobileRequests = 0;
      const withdrawalAxios =
        engineClient.payloadBuilder.engineClient.axiosInstance;
      const ddaInterceptor =
        indexerClient.axiosInstance.interceptors.response.use((response) => {
          const address = asRecord(
            response.data,
            'production DDA response',
          ).v1_address;
          assert.ok(typeof address === 'string' && isAddress(address));
          assert.notEqual(address, zeroAddress);
          ddaReads += 1;
          return response;
        });
      const nonceInterceptor = withdrawalAxios.interceptors.response.use(
        (response) => {
          const wire = asRecord(response.data, 'production nonce response');
          assert.equal(wire.status, 'success');
          const nonce = asRecord(wire.data, 'production nonce data').tx_nonce;
          assert.ok(typeof nonce === 'string');
          assert.match(nonce, /^\d+$/);
          nonceReads += 1;
          return response;
        },
      );
      // Fail closed if a regression reaches submission; this test must never dispatch a Tip.
      const mobileInterceptor =
        mobileClient.axiosInstance.interceptors.request.use(() => {
          mobileRequests += 1;
          throw new Error(
            'Owner-signing sanity must not send a Mobile request.',
          );
        });
      try {
        await assert.rejects(
          () =>
            mobileClient.sendTip({
              subaccountOwner: linkedAccount.address,
              subaccountName: 'default',
              chainId: chain.id,
              verifyingAddr: client.context.contractAddresses.endpoint,
              recipientSubaccount: {
                subaccountOwner: recipientAccount.address,
                subaccountName: 'default',
              },
              amount: '5000000',
              backgroundId: 'tip-plain',
              visibility: 'private',
              maxFeeX18: '0',
            }),
          WalletNotProvidedError,
        );
        assert.equal(ddaReads, 1);
        assert.equal(nonceReads, 1);
        assert.equal(mobileRequests, 0);
      } finally {
        indexerClient.axiosInstance.interceptors.response.eject(ddaInterceptor);
        withdrawalAxios.interceptors.response.eject(nonceInterceptor);
        mobileClient.axiosInstance.interceptors.request.eject(
          mobileInterceptor,
        );
      }
    });
  },
);
