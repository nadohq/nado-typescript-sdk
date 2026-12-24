import { ChainEnv } from '@nadohq/shared';

/**
 * OTC service origin per chain env. `local` uses the testnet service; there is no localhost
 * deployment. These hosts are for browsers: mainnet only serves `execute` to a browser on the
 * web app's own origin, and answers anything else with a 403 that has no `status`.
 */
export const OTC_CLIENT_ENDPOINTS: Record<ChainEnv, string> = {
  local: 'https://otc.test.nado.xyz',
  inkTestnet: 'https://otc.test.nado.xyz',
  inkMainnet: 'https://otc.prod.nado.xyz',
};

/**
 * Taker quote socket per chain env. The caller opens it. Mainnet only takes a handshake from
 * a browser on the web app's own origin.
 */
export const OTC_RFQ_WS_CLIENT_ENDPOINTS: Record<ChainEnv, string> = {
  local: 'wss://otc.test.nado.xyz/v1/rfqs/ws',
  inkTestnet: 'wss://otc.test.nado.xyz/v1/rfqs/ws',
  inkMainnet: 'wss://otc.prod.nado.xyz/v1/rfqs/ws',
};
