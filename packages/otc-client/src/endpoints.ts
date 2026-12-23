import { ChainEnv } from '@nadohq/shared';

/**
 * OTC service origin per chain env. `local` uses the testnet service; there is no localhost
 * deployment. These hosts are for browsers: mainnet refuses `execute` from anything but the
 * web app's own origin. Other clients use the service's `otc.{test,prod}.nado-backend.xyz`
 * hosts.
 */
export const OTC_CLIENT_ENDPOINTS: Record<ChainEnv, string> = {
  local: 'https://otc.test.nado.xyz',
  inkTestnet: 'https://otc.test.nado.xyz',
  inkMainnet: 'https://otc.prod.nado.xyz',
};

/**
 * Taker quote socket per chain env. The caller opens it. This host only takes a handshake
 * from a browser; other clients connect to the same path on the service's
 * `otc.{test,prod}.nado-backend.xyz` host.
 */
export const OTC_RFQ_WS_CLIENT_ENDPOINTS: Record<ChainEnv, string> = {
  local: 'wss://otc.test.nado.xyz/v1/rfqs/ws',
  inkTestnet: 'wss://otc.test.nado.xyz/v1/rfqs/ws',
  inkMainnet: 'wss://otc.prod.nado.xyz/v1/rfqs/ws',
};
