import { Hex, isHex, size, TypedDataDomain, zeroAddress } from 'viem';
import {
  OtcQuoteAuthMessageParams,
  OtcQuoteAuthTypedDataParams,
  OtcRfqWsUrlParams,
} from './types/clientTypes';
import {
  OtcServerAuthChallenge,
  OtcServerRfqAuthenticateRequest,
} from './types/serverTypes';

/**
 * How long a quote authentication lasts from the moment the service opens the socket.
 */
export const OTC_QUOTE_AUTH_TTL_MS = 3_600_000;

/**
 * How long after the socket opens the service still accepts `authenticate`.
 */
export const OTC_QUOTE_AUTH_SIGN_IN_WINDOW_MS = 120_000;

/**
 * Clock difference tolerated between this machine and the service when checking a challenge.
 */
export const OTC_QUOTE_AUTH_CLOCK_SKEW_MS = 120_000;

/**
 * EIP-712 types of the quote authentication. The field order is part of the signed type hash.
 */
export const OTC_QUOTE_AUTH_TYPES = {
  OtcQuoteAuth: [
    { name: 'sender', type: 'bytes32' },
    { name: 'nonce', type: 'bytes32' },
    { name: 'expiration', type: 'uint64' },
  ],
} as const;

/**
 * Why a quote authentication was not signed.
 *
 * - `invalid_challenge`: the challenge is not a 32-byte nonce with a safe-integer expiration.
 * - `challenge_expiration_out_of_range`: the expiration is not the service's one-hour lifetime.
 * - `signer_unavailable`: the requested signer is not set on the client.
 * - `signer_mismatch`: the requested signer is not the address the caller expected.
 */
export type OtcQuoteAuthErrorCode =
  | 'invalid_challenge'
  | 'challenge_expiration_out_of_range'
  | 'signer_unavailable'
  | 'signer_mismatch';

/**
 * Error thrown before signing when a quote authentication must not be signed. Nothing was sent
 * and no wallet prompt was shown.
 */
export class OtcQuoteAuthError extends Error {
  constructor(readonly code: OtcQuoteAuthErrorCode) {
    super(`OTC quote auth not signed: ${code}`);
    this.name = 'OtcQuoteAuthError';
  }
}

/**
 * Gives the EIP-712 domain of the quote authentication. It is separate from the Nado order
 * domain, so the signature cannot be replayed as an order or any other Nado request.
 *
 * @param chainId Chain ID of the OTC service's environment
 * @returns The fixed `Nado OTC` domain for that chain
 */
export function getOtcQuoteAuthDomain(chainId: number): TypedDataDomain {
  return {
    name: 'Nado OTC',
    version: '0.0.1',
    chainId,
    verifyingContract: zeroAddress,
  };
}

/**
 * Builds the typed data a signer signs to read private quotes on one socket, for signing
 * outside {@link OtcClient.signQuoteAuth}. Check the challenge with
 * {@link validateOtcAuthChallenge} first.
 *
 * @param params Chain, full 32-byte sender, and the challenge's nonce and expiration
 * @returns Arguments for viem's `signTypedData` / `hashTypedData`
 */
export function getOtcQuoteAuthTypedData(params: OtcQuoteAuthTypedDataParams) {
  return {
    domain: getOtcQuoteAuthDomain(params.chainId),
    types: OTC_QUOTE_AUTH_TYPES,
    primaryType: 'OtcQuoteAuth',
    message: {
      sender: params.sender,
      nonce: params.nonce,
      expiration: BigInt(params.expiration),
    },
  } as const;
}

function isBytes32Hex(value: unknown): value is Hex {
  return isHex(value, { strict: true }) && size(value) === 32;
}

/**
 * Checks an `auth_challenge` frame before anything is signed. The expiration must match the
 * service's fixed lifetime, counted from when the socket opened: at most
 * {@link OTC_QUOTE_AUTH_TTL_MS} ahead, and no further behind than the sign-in window, each
 * widened by {@link OTC_QUOTE_AUTH_CLOCK_SKEW_MS}.
 *
 * @param challenge The parsed frame, untrusted
 * @param nowMs Current Unix time in milliseconds
 * @returns The challenge, typed
 * @throws {OtcQuoteAuthError} `invalid_challenge` or `challenge_expiration_out_of_range`
 */
export function validateOtcAuthChallenge(
  challenge: unknown,
  nowMs: number,
): OtcServerAuthChallenge {
  if (typeof challenge !== 'object' || challenge === null) {
    throw new OtcQuoteAuthError('invalid_challenge');
  }
  const { type, nonce, expiration } = challenge as Record<string, unknown>;
  if (
    type !== 'auth_challenge' ||
    !isBytes32Hex(nonce) ||
    !Number.isSafeInteger(expiration)
  ) {
    throw new OtcQuoteAuthError('invalid_challenge');
  }
  const remainingMs = (expiration as number) - nowMs;
  if (
    remainingMs > OTC_QUOTE_AUTH_TTL_MS + OTC_QUOTE_AUTH_CLOCK_SKEW_MS ||
    remainingMs <
      OTC_QUOTE_AUTH_TTL_MS -
        OTC_QUOTE_AUTH_SIGN_IN_WINDOW_MS -
        OTC_QUOTE_AUTH_CLOCK_SKEW_MS
  ) {
    throw new OtcQuoteAuthError('challenge_expiration_out_of_range');
  }
  return { type, nonce, expiration: expiration as number };
}

/**
 * Builds the `authenticate` message for the RFQ socket from an already-signed challenge. Send
 * it once per socket, before any `subscribe`, and match the ack by `id`.
 *
 * @param params Request ID, the signed fields, and the 65-byte signature
 * @returns The message to serialize and send
 */
export function buildOtcQuoteAuthMessage(
  params: OtcQuoteAuthMessageParams,
): OtcServerRfqAuthenticateRequest {
  return {
    method: 'authenticate',
    id: params.id,
    tx: {
      sender: params.sender,
      nonce: params.nonce,
      expiration: params.expiration,
    },
    signature: params.signature,
  };
}

/**
 * Builds an RFQ socket URL with an explicit authentication mode. `typed` sockets receive an
 * `auth_challenge` and read owner quotes after `authenticate`; `public` sockets read public
 * quotes only. Neither uses cookies.
 *
 * @param params Socket URL without a query, e.g. from {@link OTC_RFQ_WS_CLIENT_ENDPOINTS}, the mode, and the builder if any
 * @returns The URL to open
 */
export function buildOtcRfqWsUrl(params: OtcRfqWsUrlParams): string {
  const builder = params.builderId ? `&builder_id=${params.builderId}` : '';
  return `${params.url}?auth=${params.authMode}${builder}`;
}
