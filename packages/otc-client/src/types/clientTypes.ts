import { EngineServerPlaceOrderParams } from '@nadohq/engine-client';
import { Hex } from 'viem';
import { OtcQuoteSizeUnit, OtcServerAdmission } from './serverTypes';

/** For requests that must not wait forever. */
export interface OtcRequestTimeoutParams {
  /**
   * Gives up on the response after this many milliseconds and throws `OtcResponseError`
   * (`timeout`). Giving up on an `execute` does not cancel it. No limit when omitted. A whole
   * number from 1 to `OTC_MAX_REQUEST_TIMEOUT_MS`; anything else throws `OtcRequestError`
   * (`invalid_timeout`) before the request is sent.
   */
  timeoutMs?: number;
}

/**
 * Signed Nado order the OTC service settles. An engine `place_order` payload without
 * `id`, `spot_leverage`, and `borrow_margin`.
 */
export type OtcServerTakerOrderParams = Omit<
  EngineServerPlaceOrderParams,
  'id' | 'spot_leverage' | 'borrow_margin'
>;

export interface OtcExecuteParams extends OtcRequestTimeoutParams {
  /** Client-generated idempotency key, 1–128 bytes. Identifies this intent in status reads. */
  dealId: string;
  taker: OtcServerTakerOrderParams;
  /** The route. The service requires it and has no default. */
  pricerId?: string;
  /**
   * Browser verification ticket for this one request, sent as the `x-otc-admission` header.
   * It is never stored on the client or sent with any other request.
   */
  admissionTicket?: string;
}

export interface OtcGetExecutionStatusParams extends OtcRequestTimeoutParams {
  dealId: string;
  takerDigest: string;
}

export interface OtcGetAdmissionParams extends OtcRequestTimeoutParams {
  /** The Turnstile widget's response token. Single use. */
  token: string;
}

/**
 * Why the admission exchange issued no ticket:
 * - `invalid_request` (HTTP 400): the token is empty or too long.
 * - `verification_failed` (HTTP 403): the token was not accepted. Verify again for a new one.
 * - `rate_limited` (HTTP 429): too many exchanges. Wait `retryAfterMs`.
 * - `verification_unavailable` (HTTP 503): the service could not check the token.
 */
export type OtcAdmissionErrorCode =
  | 'invalid_request'
  | 'verification_failed'
  | 'rate_limited'
  | 'verification_unavailable';

/**
 * Outcome of the admission exchange:
 * - `admitted`: a ticket, valid until `expiresAtMs`.
 * - `not_required`: this client needs no ticket now. This grants nothing for later.
 * - `rejected`: no ticket was issued.
 */
export type OtcAdmissionResult =
  | {
      status: 'admitted';
      ticket: OtcServerAdmission['ticket'];
      /** Unix milliseconds. */
      expiresAtMs: number;
    }
  | { status: 'not_required' }
  | {
      status: 'rejected';
      error: OtcAdmissionErrorCode;
      /** From the `Retry-After` header, when the service sent one. */
      retryAfterMs?: number;
    };

/** An `admit` message for an RFQ socket. */
export interface OtcRfqAdmitParams {
  id: number;
  /** `ticket` from {@link OtcAdmissionResult}. */
  ticket: string;
}

export interface OtcGetReadyParams {
  pricerId?: string;
}

export interface OtcGetAuthNonceParams {
  /** The 32-byte subaccount the login is bound to. */
  sender: string;
}

export interface OtcSiweMessageParams {
  /** Host of the page origin, e.g. `testnet.nado.xyz`. */
  domain: string;
  /** The page origin, with no path or trailing slash. */
  uri: string;
  /** The signing address, EIP-55 checksummed: the owner or the sender's linked signer. */
  address: string;
  chainId: number;
  nonce: string;
  /** `issued_at_ms` from the nonce response; a local clock can be rejected as future. */
  issuedAtMs: number;
  /** The same sender as the nonce request. */
  sender: string;
}

/** The login's page and chain. The sender is the wallet client's owner and this subaccount. */
export type OtcLoginParams = Pick<
  OtcSiweMessageParams,
  'domain' | 'uri' | 'chainId'
> & {
  subaccountName: string;
};

export interface OtcVerifyAuthParams {
  /** The SIWE text exactly as signed. */
  message: string;
  /** 65-byte hex `personal_sign` signature of `message`. */
  signature: string;
}

/**
 * Route coverage. HTTP 200 is ready; 400 and 503 are not. This does not guarantee liquidity
 * or that an order will be accepted.
 */
export interface OtcReadyResult {
  httpStatus: number;
  ready: boolean;
}

/**
 * One quote subscription. `wallet` is a 20-byte address, not a 32-byte subaccount.
 * `size` is a non-zero signed x18 integer string.
 */
export interface OtcQuoteStream {
  type: 'quote';
  productId: number;
  wallet: string;
  size: string;
  sizeUnit: OtcQuoteSizeUnit;
  /** The route. The service requires it and has no default. */
  pricerId?: string;
}

/** Subscribe or unsubscribe target: 1–100 streams, applied atomically. */
export interface OtcRfqSubscriptionParams {
  id: number;
  streams: OtcQuoteStream[];
}

/**
 * Authentication mode of an RFQ socket. `typed` reads owner quotes after an in-band signature;
 * `public` reads public quotes only.
 */
export type OtcQuoteAuthMode = 'typed' | 'public';

export interface OtcRfqWsUrlParams {
  /** The RFQ socket URL, without a query. */
  url: string;
  authMode: OtcQuoteAuthMode;
  /** The builder's `u16` ID. Omitted or `0` means no builder. */
  builderId?: number;
}

/**
 * Which of the client's wallet clients signs a quote authentication. There is no fallback
 * from one to the other.
 */
export type OtcQuoteAuthSigner = 'linkedSigner' | 'wallet';

export interface OtcQuoteAuthTypedDataParams {
  /** Chain ID of the OTC service's environment. */
  chainId: number;
  /** The full 32-byte subaccount the quotes are read for. */
  sender: Hex;
  /** `nonce` from the socket's `auth_challenge`. */
  nonce: Hex;
  /** `expiration` from the socket's `auth_challenge`, Unix milliseconds. */
  expiration: number;
}

export interface OtcQuoteAuthMessageParams extends Omit<
  OtcQuoteAuthTypedDataParams,
  'chainId'
> {
  id: number;
  /** 65-byte EIP-712 signature of the typed data. */
  signature: Hex;
}

export interface OtcSignQuoteAuthParams {
  /** Request ID of the `authenticate` message. Its ack carries the same ID. */
  id: number;
  /** The `auth_challenge` frame received on the socket being authenticated. */
  challenge: unknown;
  /** Chain ID of the OTC service's environment. */
  chainId: number;
  subaccountOwner: string;
  subaccountName: string;
  signer: OtcQuoteAuthSigner;
  /** The address expected to sign. Signing is refused when the chosen signer differs. */
  signerAddress: string;
}
