/**
 * Why an OTC response was not returned:
 * - `transport`: the request failed without an HTTP response.
 * - `timeout`: no response arrived within the request's `timeoutMs`.
 * - `unexpected_status`: an HTTP status the endpoint does not document.
 * - `malformed_response`: the body is not the shape the endpoint documents for its HTTP status.
 * - `execution_mismatch`: an execution record for another `deal_id` or `taker_digest`.
 */
export type OtcResponseErrorCode =
  | 'transport'
  | 'timeout'
  | 'unexpected_status'
  | 'malformed_response'
  | 'execution_mismatch';

/**
 * Error thrown when the OTC service gave no usable answer. It says nothing about whether a
 * submitted order was accepted: after an `execute`, read the original deal's status. It never
 * carries the request, its headers or the response body.
 */
export class OtcResponseError extends Error {
  constructor(
    readonly code: OtcResponseErrorCode,
    /** HTTP status of the response, when there was one. */
    readonly httpStatus?: number,
  ) {
    super(`OTC response refused: ${code}`);
    this.name = 'OtcResponseError';
  }
}
