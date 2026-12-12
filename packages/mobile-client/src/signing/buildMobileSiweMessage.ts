import { getAddress } from 'viem';
import { MobileSiweMessageParams } from '../types/clientTypes';

/**
 * Default statement of a Login Session SIWE message. The service does not check it.
 */
export const MOBILE_SIWE_STATEMENT = 'Sign in to Nado Mobile.';

/**
 * Builds the EIP-4361 text the mobile service verifies for a Login Session. The service rejects any message
 * that differs from its canonical serialization, so the address is EIP-55 checksummed, the resource URN is
 * lowercase, and `issuedAt` / `expirationTime` must be the nonce response's strings, unchanged. Sign it with
 * `personal_sign` and send it unchanged to `verifyAuth`.
 */
export function buildMobileSiweMessage({
  domain,
  uri,
  address,
  chainId,
  nonce,
  issuedAt,
  expirationTime,
  statement = MOBILE_SIWE_STATEMENT,
  wallet,
  sender,
}: MobileSiweMessageParams): string {
  const resource =
    wallet != null
      ? `urn:nado:wallet:${wallet.toLowerCase()}`
      : `urn:nado:subaccount:${sender.toLowerCase()}`;
  return [
    `${domain} wants you to sign in with your Ethereum account:`,
    getAddress(address),
    '',
    statement,
    '',
    `URI: ${uri}`,
    'Version: 1',
    `Chain ID: ${chainId}`,
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt}`,
    `Expiration Time: ${expirationTime}`,
    'Resources:',
    `- ${resource}`,
  ].join('\n');
}
