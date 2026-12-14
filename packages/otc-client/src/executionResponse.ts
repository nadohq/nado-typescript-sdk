import { OtcResponseError } from './responseError';
import { OTC_ERROR_CODES } from './types/otcErrorCodes';
import { OtcServerExecutionResponse } from './types/serverTypes';

interface ValidateExecutionResponseParams {
  /** Only `execute` passes the browser verification gate; a status read never does. */
  endpoint: 'execute' | 'status';
  httpStatus: number;
  data: unknown;
  /** The request's `deal_id`. A record must carry exactly this one. */
  dealId: string;
  /** The request's `taker_digest`, for a status read. A record must carry this one. */
  takerDigest?: string;
}

const DIGEST_PATTERN = /^0x[0-9a-f]{64}$/;

function isOptional(value: unknown, type: 'string' | 'boolean') {
  return value === undefined || typeof value === type;
}

/**
 * Checks an execution response against its endpoint and HTTP status and returns the body
 * unchanged.
 *
 * - HTTP 200 is an execution record: `deal_id` and `taker_digest` are the request's, and
 *   `status` is one of the three documented variants.
 * - Any other status is a refusal before a record was read: a `failure` with `error` and
 *   `error_code` and no record fields.
 * - HTTP 403 and `BROWSER_VERIFICATION_REQUIRED` only ever come together, on `execute`, with the
 *   complete documented refusal. Any other 403 is not an execution response.
 *
 * @throws {OtcResponseError} `malformed_response` or `execution_mismatch`
 */
export function validateOtcExecutionResponse({
  endpoint,
  httpStatus,
  data,
  dealId,
  takerDigest,
}: ValidateExecutionResponseParams): OtcServerExecutionResponse {
  const malformed = new OtcResponseError('malformed_response', httpStatus);
  if (typeof data !== 'object' || data === null) {
    throw malformed;
  }
  const body = data as Record<string, unknown>;
  const hasError =
    typeof body.error === 'string' && Number.isSafeInteger(body.error_code);
  if (
    !isOptional(body.error, 'string') ||
    !(body.error_code === undefined || Number.isSafeInteger(body.error_code)) ||
    !isOptional(body.failure_source, 'string') ||
    !isOptional(body.failure_stage, 'string') ||
    !isOptional(body.upstream_error_code, 'string') ||
    !isOptional(body.recovery_action, 'string') ||
    !isOptional(body.retryable, 'boolean') ||
    !isOptional(body.settlement_id, 'string') ||
    !(
      body.retry_after_ms === undefined ||
      (Number.isSafeInteger(body.retry_after_ms) &&
        (body.retry_after_ms as number) >= 0)
    )
  ) {
    throw malformed;
  }
  const isVerificationRefusal =
    body.error_code === OTC_ERROR_CODES.BROWSER_VERIFICATION_REQUIRED;

  if (httpStatus !== 200) {
    if (body.status !== 'failure' || !hasError) {
      throw malformed;
    }
    if (isVerificationRefusal !== (httpStatus === 403)) {
      throw malformed;
    }
    if (
      isVerificationRefusal &&
      (endpoint !== 'execute' ||
        body.failure_source !== 'otc' ||
        body.failure_stage !== 'admission' ||
        body.recovery_action !== 'wait' ||
        body.retryable !== true)
    ) {
      throw malformed;
    }
    return body as unknown as OtcServerExecutionResponse;
  }

  if (
    typeof body.deal_id !== 'string' ||
    typeof body.taker_digest !== 'string' ||
    !DIGEST_PATTERN.test(body.taker_digest) ||
    isVerificationRefusal
  ) {
    throw malformed;
  }
  const isKnownVariant =
    body.status === 'success' ||
    body.status === 'pending_resolution' ||
    (body.status === 'failure' && hasError);
  if (!isKnownVariant) {
    throw malformed;
  }
  if (
    body.deal_id !== dealId ||
    (takerDigest !== undefined &&
      body.taker_digest !== takerDigest.toLowerCase())
  ) {
    throw new OtcResponseError('execution_mismatch', httpStatus);
  }
  return body as unknown as OtcServerExecutionResponse;
}
