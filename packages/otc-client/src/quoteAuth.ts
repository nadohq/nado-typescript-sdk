import { Hex, TypedDataDomain, zeroAddress } from 'viem';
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
 * Why a quote authentication was refused.
 *
 * - `invalid_request_id`: the request ID is not a non-negative safe integer.
 * - `invalid_challenge`: the challenge is not exactly a type, a 32-byte nonce and a non-negative safe-integer expiration.
 * - `challenge_expiration_out_of_range`: the expiration is not the service's one-hour lifetime.
 * - `invalid_signer`: the signer selector is neither `'linkedSigner'` nor `'wallet'`.
 * - `signer_unavailable`: the requested signer is not set on the client.
 * - `signer_mismatch`: the requested signer is not the address the caller expected.
 * - `invalid_sender`: the sender is not a 32-byte subaccount of a real owner.
 * - `invalid_signature`: the signature is not 65 bytes with a recovery value of 0, 1, 27 or 28.
 * - `invalid_ws_url`: the socket URL already has a query or fragment, or the mode is unknown.
 * - `invalid_builder_id`: the builder ID is not an integer `u16`.
 */
export type OtcQuoteAuthErrorCode =
  | 'invalid_request_id'
  | 'invalid_challenge'
  | 'challenge_expiration_out_of_range'
  | 'invalid_signer'
  | 'signer_unavailable'
  | 'signer_mismatch'
  | 'invalid_sender'
  | 'invalid_signature'
  | 'invalid_ws_url'
  | 'invalid_builder_id';

/**
 * Error thrown when a quote authentication input is refused. Nothing was sent. Every code
 * except `invalid_signature` is raised before any signer is invoked.
 */
export class OtcQuoteAuthError extends Error {
  constructor(readonly code: OtcQuoteAuthErrorCode) {
    super(`OTC quote auth refused: ${code}`);
    this.name = 'OtcQuoteAuthError';
  }
}

const BYTES32_HEX = /^0x[0-9a-fA-F]{64}$/;
const SIGNATURE_HEX = /^0x[0-9a-fA-F]{128}(00|01|1[bB]|1[cC])$/;
// Owners the service never authenticates: the zero address and the public quote wallet
const PLACEHOLDER_OWNERS = [
  zeroAddress,
  '0xfffffffffffffffffffffffffffffffffffffffe',
];

function isBytes32Hex(value: unknown): value is Hex {
  return typeof value === 'string' && BYTES32_HEX.test(value);
}

// The service reads request IDs and expirations as u64; JSON numbers are exact only while safe
function isSafeUint(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

/**
 * Checks the request ID of an `authenticate` message, before anything is signed.
 *
 * @param id The request ID, untrusted
 * @returns The ID, typed
 * @throws {OtcQuoteAuthError} `invalid_request_id` unless it is a non-negative safe integer
 */
export function validateOtcQuoteAuthRequestId(id: unknown): number {
  if (!isSafeUint(id)) {
    throw new OtcQuoteAuthError('invalid_request_id');
  }
  return id;
}

/**
 * Checks the full 32-byte subaccount a quote authentication is for, before anything is signed.
 *
 * @param sender The subaccount, untrusted
 * @returns The sender, typed
 * @throws {OtcQuoteAuthError} `invalid_sender` unless it is 32 bytes of hex owned by a real address
 */
export function validateOtcQuoteAuthSender(sender: unknown): Hex {
  if (
    !isBytes32Hex(sender) ||
    PLACEHOLDER_OWNERS.includes(sender.slice(0, 42).toLowerCase())
  ) {
    throw new OtcQuoteAuthError('invalid_sender');
  }
  return sender;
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

/**
 * Checks an `auth_challenge` frame before anything is signed. The frame must carry exactly its
 * three fields, so a signer is never shown anything the service added. The expiration must be
 * {@link OTC_QUOTE_AUTH_TTL_MS} ahead, within {@link OTC_QUOTE_AUTH_CLOCK_SKEW_MS} either way.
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
    Object.keys(challenge).length !== 3 ||
    type !== 'auth_challenge' ||
    !isBytes32Hex(nonce) ||
    !isSafeUint(expiration)
  ) {
    throw new OtcQuoteAuthError('invalid_challenge');
  }
  const lifetimeMs = expiration - nowMs;
  if (
    Math.abs(lifetimeMs - OTC_QUOTE_AUTH_TTL_MS) > OTC_QUOTE_AUTH_CLOCK_SKEW_MS
  ) {
    throw new OtcQuoteAuthError('challenge_expiration_out_of_range');
  }
  return { type, nonce, expiration };
}

/**
 * Builds the `authenticate` message for the RFQ socket from an already-signed challenge. Send
 * it once per socket, before any `subscribe`, and match the ack by `id`.
 *
 * @param params Request ID, the signed fields, and the 65-byte signature
 * @returns The message to serialize and send
 * @throws {OtcQuoteAuthError} `invalid_request_id`, `invalid_sender`, `invalid_challenge` or `invalid_signature` when a field is not what the service accepts
 */
export function buildOtcQuoteAuthMessage(
  params: OtcQuoteAuthMessageParams,
): OtcServerRfqAuthenticateRequest {
  const id = validateOtcQuoteAuthRequestId(params.id);
  const sender = validateOtcQuoteAuthSender(params.sender);
  if (!isBytes32Hex(params.nonce) || !isSafeUint(params.expiration)) {
    throw new OtcQuoteAuthError('invalid_challenge');
  }
  if (
    typeof params.signature !== 'string' ||
    !SIGNATURE_HEX.test(params.signature)
  ) {
    throw new OtcQuoteAuthError('invalid_signature');
  }
  return {
    method: 'authenticate',
    id,
    tx: {
      sender,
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
 * @param params Socket URL without a query or fragment, e.g. from {@link OTC_RFQ_WS_CLIENT_ENDPOINTS}, the mode, and the builder if any
 * @returns The URL to open
 * @throws {OtcQuoteAuthError} `invalid_ws_url` or `invalid_builder_id`
 */
export function buildOtcRfqWsUrl(params: OtcRfqWsUrlParams): string {
  const { url, authMode, builderId = 0 } = params;
  if (
    typeof url !== 'string' ||
    /[?#]/.test(url) ||
    (authMode !== 'typed' && authMode !== 'public')
  ) {
    throw new OtcQuoteAuthError('invalid_ws_url');
  }
  if (!Number.isInteger(builderId) || builderId < 0 || builderId > 0xffff) {
    throw new OtcQuoteAuthError('invalid_builder_id');
  }
  const builder = builderId ? `&builder_id=${builderId}` : '';
  return `${url}?auth=${authMode}${builder}`;
}
