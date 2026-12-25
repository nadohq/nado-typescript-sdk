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

/** The products one route has declared for OTC. */
export interface OtcServerMarket {
  /** The route. */
  pricer_id: string;
  /** Products the route has declared. */
  product_ids: number[];
}

/** Sorted by route. A route that has declared no products is left out. */
export interface OtcServerMarkets {
  /** One entry per route. */
  markets: OtcServerMarket[];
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
  /** The customer's maker order digests, for the Archive lookup when the record is gone. */
  customer_maker_digests?: string[];
}

export interface OtcServerExecutionPendingResolution extends OtcServerExecutionDiagnostics {
  status: 'pending_resolution';
  deal_id: string;
  taker_digest: string;
  error?: string;
  error_code?: number;
  /** The customer's maker order digests, for the Archive lookup when the record is gone. */
  customer_maker_digests?: string[];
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

export type OtcServerRfqMessage = OtcServerRfqAck | OtcServerQuoteBatch;
