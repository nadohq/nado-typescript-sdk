import { Address, Hex } from 'viem';
import { MobileServerSuccessResponse } from './serverBaseTypes';

/**
 * Wire body for `POST /auth/nonce`. Exactly one of `wallet` or `sender` is present; the service rejects
 * unknown fields.
 */
export type MobileServerAuthNonceRequest = {
  /** SIWE domain, `host[:port]` of `uri`. */
  domain: string;
  /** SIWE URI; must equal the HTTP `Origin` header when one is sent. */
  uri: string;
} & (
  | {
      /** Wallet the Login Session acts for. */
      wallet: Address;
    }
  | {
      /** Bytes32 subaccount the Login Session is bound to. */
      sender: Hex;
    }
);

/**
 * Success body of `POST /auth/nonce`. The nonce is single-use, bound to `(domain, uri, target)` and valid
 * for 60 seconds.
 */
export interface MobileServerAuthNonceResponse extends MobileServerSuccessResponse {
  /** Single-use SIWE nonce. */
  nonce: string;
  /** RFC 3339 server time for the SIWE `Issued At` line. */
  issued_at: string;
  /** RFC 3339 server time for the SIWE `Expiration Time` line. */
  expires_at: string;
  /** `issued_at` in Unix milliseconds. */
  issued_at_ms: number;
  /** `expires_at` in Unix milliseconds. */
  expires_at_ms: number;
  /** Chain ID the SIWE message must name. */
  chain_id: number;
  /** Lowercase `urn:nado:wallet:…` or `urn:nado:subaccount:…` resource the message must name. */
  resource: string;
}

/**
 * Login Session metadata as returned by the auth routes.
 */
export interface MobileServerLoginSessionMetadata {
  /** Login Session UUID. */
  id: string;
  /** Owning wallet, lowercase. */
  wallet: Address;
  /** Wallet-wide owner session, or a session bound to one subaccount. */
  scope: 'wallet' | 'subaccount';
  /** Bound bytes32 subaccount for a `subaccount` scope, otherwise null. */
  subaccount: Hex | null;
  /** SIWE signer, lowercase. */
  signer: Address;
  /** Whether the signer is the wallet owner or its linked signer. */
  signer_kind: 'owner' | 'linked';
  /** Chain ID the session was created on. */
  chain_id: number;
  /** Creation time in Unix milliseconds. */
  created_at_ms: number;
  /** Last refresh time in Unix milliseconds. */
  last_refreshed_at_ms: number;
  /** End of the sliding refresh window in Unix milliseconds. */
  expires_at_ms: number;
}

/**
 * Success body of `POST /auth/verify` and `POST /auth/refresh`.
 */
export interface MobileServerAuthTokenPairResponse extends MobileServerSuccessResponse {
  /** ES256 JWT sent as `Authorization: Bearer`. */
  access_token: string;
  /** Always `Bearer`. */
  token_type: 'Bearer';
  /** Access token lifetime in seconds. */
  expires_in: number;
  /** Access token expiry in Unix milliseconds. */
  access_token_expires_at_ms: number;
  /** Opaque refresh token, rotated by every refresh. */
  refresh_token: string;
  /** Refresh token expiry in Unix milliseconds. */
  refresh_token_expires_at_ms: number;
  /** Session the tokens belong to. */
  session: MobileServerLoginSessionMetadata;
}
