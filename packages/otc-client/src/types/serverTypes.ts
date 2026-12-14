import { Hex } from 'viem';

export type OtcQuoteSizeUnit = 'base' | 'quote';

export interface OtcServerAuthNonce {
  nonce: string;
  issued_at_ms: number;
  /** The nonce lasts 60s from issuance. */
  expires_at_ms: number;
  session_expires_at_ms: number | null;
}

/** The verified login identity. The session itself lives in an HttpOnly cookie. */
export interface OtcServerAuthSession {
  owner: string;
  sender: string;
  signer: string;
  expires_at_ms: number;
}

interface OtcServerExecutionDiagnostics {
  failure_source?: string;
  failure_stage?: string;
  upstream_error_code?: string;
  retryable?: boolean;
  /**
   * Documented values are `sign_new_order`, `reconcile`, `wait`, and `none`. Anything else is
   * returned as-is. No value authorizes resending a signed order.
   */
  recovery_action?: string;
  retry_after_ms?: number;
}

export interface OtcServerExecutionSuccess {
  status: 'success';
  deal_id: string;
  taker_digest: string;
  settlement_id?: string;
}

/**
 * A failed execution record (HTTP 200, with `deal_id` and `taker_digest`), or a refusal before
 * any record was read (any other HTTP status, with neither).
 */
export interface OtcServerExecutionFailure extends OtcServerExecutionDiagnostics {
  status: 'failure';
  error: string;
  error_code: number;
  deal_id?: string;
  taker_digest?: string;
}

export interface OtcServerExecutionPendingResolution extends OtcServerExecutionDiagnostics {
  status: 'pending_resolution';
  deal_id: string;
  taker_digest: string;
  error?: string;
  error_code?: number;
}

/** JSON body from `POST /v1/executor` and `POST /v1/executor/status`, including non-200 responses. */
export type OtcServerExecutionResponse =
  | OtcServerExecutionSuccess
  | OtcServerExecutionFailure
  | OtcServerExecutionPendingResolution;

/** JSON body of `GET /v1/rfqs/status`. A hint for the page; the service decides for itself. */
export interface OtcServerRfqStatus {
  public_quotes_enabled: boolean;
  /** The environment's browser verification switch. */
  browser_verification_enabled: boolean;
  /** Whether this client needs a ticket now. False when the switch is off or the client is exempt. */
  browser_verification_required: boolean;
  /** The Turnstile sitekey to verify with. Null unless verification is required. */
  turnstile_sitekey: string | null;
}

/** JSON body of a successful `POST /v1/admission`. */
export interface OtcServerAdmission {
  /** Opaque ticket for the `admit` socket message and the `x-otc-admission` execution header. */
  ticket: string;
  expires_at_ms: number;
}

export interface OtcServerQuoteStream {
  type: 'quote';
  product_id: number;
  wallet: string;
  size: string;
  size_unit: OtcQuoteSizeUnit;
  pricer_id?: string;
}

export interface OtcServerRfqSubscribeStreamsRequest {
  method: 'subscribe';
  id: number;
  streams: OtcServerQuoteStream[];
}

export interface OtcServerRfqUnsubscribeStreamsRequest {
  method: 'unsubscribe';
  id: number;
  streams: OtcServerQuoteStream[];
}

export type OtcServerRfqSubscriptionRequest =
  | OtcServerRfqSubscribeStreamsRequest
  | OtcServerRfqUnsubscribeStreamsRequest;

/**
 * First frame on a socket opened with `auth=typed`. It does not grant anything by itself.
 */
export interface OtcServerAuthChallenge {
  type: 'auth_challenge';
  /** 32 random bytes, valid on this socket only. */
  nonce: Hex;
  /** Unix milliseconds, one hour after the service opened the socket. */
  expiration: number;
}

export interface OtcServerRfqAuthenticateRequest {
  method: 'authenticate';
  id: number;
  /** The signed `OtcQuoteAuth` fields. */
  tx: {
    /** The full 32-byte subaccount. */
    sender: string;
    nonce: string;
    expiration: number;
  };
  /** 65-byte EIP-712 signature by the owner or the sender's linked signer. */
  signature: string;
}

/**
 * Presents a browser verification ticket on an RFQ socket. Where verification is required it
 * is the socket's first message, before `authenticate` and `subscribe`. Its ack has
 * `result: null`.
 */
export interface OtcServerRfqAdmitRequest {
  method: 'admit';
  id: number;
  /** `ticket` from the admission exchange. */
  ticket: string;
}

export type OtcServerRfqRequest =
  | OtcServerRfqSubscriptionRequest
  | OtcServerRfqAuthenticateRequest
  | OtcServerRfqAdmitRequest;

/** One quote inside a `quote_batch`. `available` includes price fields; `unavailable` omits them. */
export interface OtcServerQuote {
  product_id: number;
  type: 'quote';
  size_unit: OtcQuoteSizeUnit;
  size: string;
  wallet: string;
  pricer_id: string;
  status: string;
  price_x18?: string;
  valid_until_ms?: string;
  base_size?: string;
}

export interface OtcServerQuoteBatch {
  type: 'quote_batch';
  time: string;
  quotes: OtcServerQuote[];
}

export interface OtcServerRfqAck {
  result: null;
  id: number;
  /** Set when the server rejected the request. Absent on success. */
  error?: string;
}

/** The identity a socket is bound to after `authenticate`. Subscriptions are scoped to `owner`. */
export interface OtcServerQuoteAuthIdentity {
  owner: string;
  sender: string;
  signer: string;
  expires_at_ms: number;
}

/** Success ack of `authenticate`. A rejection is an {@link OtcServerRfqAck} with `error`. */
export interface OtcServerRfqAuthenticateAck {
  result: OtcServerQuoteAuthIdentity;
  id: number;
  error?: undefined;
}

export type OtcServerRfqMessage =
  | OtcServerRfqAck
  | OtcServerRfqAuthenticateAck
  | OtcServerAuthChallenge
  | OtcServerQuoteBatch;
