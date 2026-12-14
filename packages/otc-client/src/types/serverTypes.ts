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
   * Documented values are `retry_same_request`, `sign_new_order`, `reconcile`, `wait`, and
   * `none`. Anything else is returned as-is and does not authorize a resend.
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

export type OtcServerRfqRequest =
  | OtcServerRfqSubscriptionRequest
  | OtcServerRfqAuthenticateRequest;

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
