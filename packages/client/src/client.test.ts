import { expect, it } from '@jest/globals';
import { createPublicClient, createWalletClient, http } from 'viem';
import { ink } from 'viem/chains';
import { createNadoClient } from './createNadoClient';

it('keeps the Feed viewer-token expiry option when the wallet changes', () => {
  const publicClient = createPublicClient({
    transport: http('http://127.0.0.1:1'),
  });
  const walletClient = createWalletClient({
    account: '0x0000000000000000000000000000000000000001',
    chain: ink,
    transport: http(),
  });
  const client = createNadoClient(
    { chainEnv: 'inkMainnet', distinctFeedViewerTokenExpiry: true },
    { publicClient },
  );

  client.setWalletClient(walletClient);
  expect(client.context.mobileClient.opts.distinctFeedViewerTokenExpiry).toBe(
    true,
  );

  client.setWalletClient(undefined);
  expect(client.context.mobileClient.opts.distinctFeedViewerTokenExpiry).toBe(
    true,
  );
});
