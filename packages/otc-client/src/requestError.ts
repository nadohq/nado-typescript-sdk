/**
 * Why a request was not sent:
 * - `invalid_admission_ticket`: the ticket is not the shape the admission exchange issues.
 * - `invalid_timeout`: `timeoutMs` is not a whole number of milliseconds from 1 to
 *   {@link OTC_MAX_REQUEST_TIMEOUT_MS}.
 */
export type OtcRequestErrorCode =
  | 'invalid_admission_ticket'
  | 'invalid_timeout';

/** The longest `timeoutMs` a request accepts. */
export const OTC_MAX_REQUEST_TIMEOUT_MS = 600_000;

/**
 * Error thrown before anything is sent, because an argument could not be put on the wire. It
 * never carries the argument.
 */
export class OtcRequestError extends Error {
  constructor(readonly code: OtcRequestErrorCode) {
    super(`OTC request refused: ${code}`);
    this.name = 'OtcRequestError';
  }
}

const ADMISSION_TICKET_PATTERN = /^v1\.([1-9]\d{0,15})\.[0-9a-f]{64}$/;

/**
 * Reads the expiration out of a browser verification ticket, `v1.<expires_at_ms>.<mac>`. This
 * is the ticket's shape only: whether it is authentic, current and valid for this network is
 * the service's to decide.
 *
 * @param ticket The ticket, untrusted
 * @returns Its expiration in Unix milliseconds, or undefined when it is not a ticket
 */
export function getOtcAdmissionTicketExpiration(
  ticket: unknown,
): number | undefined {
  const expiration =
    typeof ticket === 'string'
      ? ADMISSION_TICKET_PATTERN.exec(ticket)?.[1]
      : undefined;
  return expiration !== undefined && Number.isSafeInteger(Number(expiration))
    ? Number(expiration)
    : undefined;
}
