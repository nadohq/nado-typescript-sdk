import { stringToBytes } from 'viem';
import { OtcResponseError } from './responseError';
import { OTC_ERROR_CODES } from './types/otcErrorCodes';
import { OtcServerExecutionResponse } from './types/serverTypes';

interface ValidateExecutionResponseParams {
  /** Only `execute` passes the browser verification gate; a status read never does. */
  endpoint: 'execute' | 'status';
  httpStatus: number;
  data: unknown;
  /** The request's `deal_id`, as sent. A record must carry exactly this one. */
  dealId: unknown;
  /** The request's `taker_digest`, as sent on a status read. A record must carry this one. */
  takerDigest?: unknown;
}

const MAX_DEAL_ID_BYTES = 128;

const DIGEST_PATTERN = /^0x[0-9a-f]{64}$/;
/** A digest as the service reads one: the prefix is exact, the digits are either case. */
const REQUEST_DIGEST_PATTERN = /^0x[0-9a-fA-F]{64}$/;
const I32_MIN = -2147483648;
const I32_MAX = 2147483647;

/** Fields only an execution record (HTTP 200) has. */
const RECORD_FIELDS = [
  'deal_id',
  'taker_digest',
  'settlement_id',
  'customer_maker_digests',
];
/** Fields only a failed or unresolved execution has. */
const FAILURE_FIELDS = [
  'error',
  'error_code',
  'failure_source',
  'failure_stage',
  'recovery_action',
  'retryable',
  'upstream_error_code',
];

/** The whole browser verification refusal. The service sends exactly this, under HTTP 403. */
const VERIFICATION_REFUSAL: Record<string, unknown> = {
  status: 'failure',
  error:
    'This request was not accepted. Check the status of any earlier attempt.',
  error_code: OTC_ERROR_CODES.BROWSER_VERIFICATION_REQUIRED,
  failure_source: 'otc',
  failure_stage: 'admission',
  recovery_action: 'wait',
  retryable: true,
};

/** Refusals that exist under one HTTP status only, and never inside a record. */
const HTTP_STATUS_BY_REFUSAL_CODE: Record<number, number> = {
  [OTC_ERROR_CODES.BROWSER_VERIFICATION_REQUIRED]: 403,
  [OTC_ERROR_CODES.EXECUTION_NOT_FOUND]: 404,
  [OTC_ERROR_CODES.EXECUTION_IN_PROGRESS]: 409,
};

function hasAny(body: Record<string, unknown>, fields: string[]) {
  return fields.some((field) => body[field] !== undefined);
}

function isOptional(value: unknown, type: 'string' | 'boolean') {
  return value === undefined || typeof value === type;
}

function isDigestList(value: unknown) {
  return (
    Array.isArray(value) &&
    value.every(
      (digest) => typeof digest === 'string' && DIGEST_PATTERN.test(digest),
    )
  );
}

/** Whether a refusal's error code is one the endpoint returns under this HTTP status. */
function isDocumentedRefusal(
  endpoint: ValidateExecutionResponseParams['endpoint'],
  httpStatus: number,
  body: Record<string, unknown>,
) {
  switch (httpStatus) {
    case 400:
    case 429:
    case 503:
      return (
        HTTP_STATUS_BY_REFUSAL_CODE[body.error_code as number] === undefined
      );
    case 403:
      return (
        endpoint === 'execute' &&
        Object.keys(body).length === Object.keys(VERIFICATION_REFUSAL).length &&
        Object.entries(VERIFICATION_REFUSAL).every(
          ([field, value]) => body[field] === value,
        )
      );
    case 404:
      return (
        endpoint === 'status' &&
        body.error_code === OTC_ERROR_CODES.EXECUTION_NOT_FOUND
      );
    case 409: {
      const pinnedStatus =
        HTTP_STATUS_BY_REFUSAL_CODE[body.error_code as number];
      // A status read conflicts with nothing: its only 409 is a deal still in progress.
      return endpoint === 'execute'
        ? pinnedStatus === undefined || pinnedStatus === 409
        : pinnedStatus === 409;
    }
    default:
      return false;
  }
}

/**
 * Checks an execution response against its endpoint and HTTP status and returns the body
 * unchanged.
 *
 * - HTTP 200 is an execution record: `deal_id` and `taker_digest` are the request's. A
 *   `success` has no failure fields; a `failure` or `pending_resolution` has no settlement.
 * - HTTP 400, 404, 409, 429 and 503 are refusals before a record was read: a `failure` with
 *   `error` and `error_code` and no record fields. Not found is only a 404 on a status read, and
 *   in progress is only a 409.
 * - HTTP 403 is only the complete browser verification refusal, on `execute`.
 *
 * A `recovery_action` the client does not know is returned as it is; it confirms nothing.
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
  const errorCode = body.error_code;
  if (
    !isOptional(body.error, 'string') ||
    !(
      errorCode === undefined ||
      (Number.isInteger(errorCode) &&
        (errorCode as number) >= I32_MIN &&
        (errorCode as number) <= I32_MAX)
    ) ||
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
  const hasError = body.error !== undefined && errorCode !== undefined;

  if (httpStatus !== 200) {
    if (
      body.status !== 'failure' ||
      !hasError ||
      hasAny(body, RECORD_FIELDS) ||
      !isDocumentedRefusal(endpoint, httpStatus, body)
    ) {
      throw malformed;
    }
    return body as unknown as OtcServerExecutionResponse;
  }

  if (
    typeof body.deal_id !== 'string' ||
    // The service keys no record by an empty or longer deal ID.
    !body.deal_id ||
    stringToBytes(body.deal_id).length > MAX_DEAL_ID_BYTES ||
    typeof body.taker_digest !== 'string' ||
    !DIGEST_PATTERN.test(body.taker_digest) ||
    !(
      body.customer_maker_digests === undefined ||
      isDigestList(body.customer_maker_digests)
    ) ||
    // Only a refusal says when to ask again.
    body.retry_after_ms !== undefined ||
    HTTP_STATUS_BY_REFUSAL_CODE[errorCode as number] !== undefined
  ) {
    throw malformed;
  }
  const isKnownVariant =
    body.status === 'success'
      ? !hasAny(body, FAILURE_FIELDS)
      : (body.status === 'pending_resolution' ||
          (body.status === 'failure' && hasError)) &&
        body.settlement_id === undefined;
  if (!isKnownVariant) {
    throw malformed;
  }
  // A status read was asked for one digest; a record answers it only by carrying that digest.
  if (
    body.deal_id !== dealId ||
    (endpoint === 'status' &&
      (typeof takerDigest !== 'string' ||
        !REQUEST_DIGEST_PATTERN.test(takerDigest) ||
        body.taker_digest !== takerDigest.toLowerCase()))
  ) {
    throw new OtcResponseError('execution_mismatch', httpStatus);
  }
  return body as unknown as OtcServerExecutionResponse;
}
