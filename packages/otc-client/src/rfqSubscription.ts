import { validateOtcQuoteAuthRequestId } from './quoteAuth';
import {
  getOtcAdmissionTicketExpiration,
  OtcRequestError,
} from './requestError';
import {
  OtcQuoteStream,
  OtcRfqAdmitParams,
  OtcRfqSubscriptionParams,
} from './types/clientTypes';
import {
  OtcServerQuoteStream,
  OtcServerRfqAdmitRequest,
  OtcServerRfqSubscriptionRequest,
} from './types/serverTypes';

function toServerStream(stream: OtcQuoteStream): OtcServerQuoteStream {
  return {
    type: 'quote',
    product_id: stream.productId,
    wallet: stream.wallet,
    size: stream.size,
    size_unit: stream.sizeUnit,
    ...(stream.pricerId ? { pricer_id: stream.pricerId } : {}),
  };
}

/**
 * Builds a subscribe or unsubscribe message for the RFQ socket. The service only accepts the
 * `streams[]` envelope, so one stream is a one-entry batch. `unsubscribe` uses the same
 * stream fields as the original `subscribe`.
 */
export function buildOtcRfqSubscriptionMessage<
  TMethod extends OtcServerRfqSubscriptionRequest['method'],
>(
  method: TMethod,
  params: OtcRfqSubscriptionParams,
): Extract<OtcServerRfqSubscriptionRequest, { method: TMethod }> {
  return {
    method,
    id: params.id,
    streams: params.streams.map(toServerStream),
  } as Extract<OtcServerRfqSubscriptionRequest, { method: TMethod }>;
}

/**
 * Builds the `admit` message that presents a browser verification ticket on an RFQ socket.
 * Where verification is required, send it first and wait for its ack (same `id`,
 * `result: null`, no `error`) before `authenticate` or `subscribe`. Send it once per socket.
 *
 * @throws {OtcQuoteAuthError} `invalid_request_id` unless the ID is a non-negative safe integer
 * @throws {OtcRequestError} `invalid_admission_ticket` unless the ticket has a ticket's shape
 */
export function buildOtcRfqAdmitMessage(
  params: OtcRfqAdmitParams,
): OtcServerRfqAdmitRequest {
  const id = validateOtcQuoteAuthRequestId(params.id);
  if (getOtcAdmissionTicketExpiration(params.ticket) === undefined) {
    throw new OtcRequestError('invalid_admission_ticket');
  }
  return { method: 'admit', id, ticket: params.ticket };
}
