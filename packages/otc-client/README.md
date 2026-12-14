# `@nadohq/otc-client`

HTTP client for the Nado OTC service. Submits an already-signed fill-or-kill taker order,
reads that execution back, builds quote subscriptions and quote authentication, and exchanges
a browser verification token for a ticket. No bearer token; a wallet client is only needed to
read private quotes.

The caller opens the quote WebSocket. A quote can prefill a form; `execute` does not
require one.

[Full SDK Documentation](https://nadohq.github.io/nado-typescript-sdk/index.html)

## Usage

```ts
import { OtcClient, OTC_CLIENT_ENDPOINTS } from '@nadohq/otc-client';
import { getOrderDigest } from '@nadohq/shared';

const otc = new OtcClient({ url: OTC_CLIENT_ENDPOINTS.inkMainnet });

// Keep both before submitting. They are the only way to read this deal back.
const dealId = crypto.randomUUID();
const takerDigest = getOrderDigest({ order, chainId, productId });

const result = await otc.execute({ dealId, taker, pricerId });

const status = await otc.getExecutionStatus({ dealId, takerDigest });
```

`pricerId` names the route; the service requires it and has no default.

Compute the order's digest and keep it with the `dealId` before calling `execute`. A refusal
before a record was read (any non-200 response) carries neither, and that includes
`EXECUTION_IN_PROGRESS` (HTTP 409): the deal is still executing and the response has no digest
to poll with. Read it with the `dealId` and digest kept from before, after `retry_after_ms`.

`execute` sends the order once and nothing in the client resends it. No `recovery_action`
authorizes resending a signed order.

A redirect is not followed either, since following one sends the request again: it is refused
as `malformed_response` (`unexpected_status` from `getAdmission` and `getRfqStatus`). These
requests therefore use Axios's `http` adapter in Node and its `fetch` adapter in browsers, never
XHR, which cannot refuse a redirect. A runtime whose `fetch` ignores `redirect: 'manual'` cannot
refuse one either. The deprecated login methods and `getReady` keep Axios's default transport.

A record (HTTP 200) is returned only when its `deal_id` and, on a status read, its
`taker_digest` are the ones that request was sent with. `getExecutionStatus` without the
original digest matches no record.

It is also available on a `NadoClient` context.

```ts
const result = await nadoClient.context.otcClient.execute({
  dealId,
  taker,
  pricerId,
});
```

## Private quotes

Quotes keyed by an owner address need a socket authenticated for that owner. Quotes keyed by
the public wallet `0xfffffffffffffffffffffffffffffffffffffffe` never do.

Open the socket with an explicit mode. `auth=typed` sockets receive one `auth_challenge` frame
as soon as they open; `auth=public` sockets read public quotes only. Neither mode uses cookies.

```ts
import {
  buildOtcRfqSubscriptionMessage,
  buildOtcRfqWsUrl,
  OTC_RFQ_WS_CLIENT_ENDPOINTS,
  OtcServerRfqMessage,
} from '@nadohq/otc-client';

const ws = new WebSocket(
  buildOtcRfqWsUrl({
    url: OTC_RFQ_WS_CLIENT_ENDPOINTS.inkMainnet,
    authMode: 'typed',
  }),
);

// Attach before the socket opens: the challenge is sent once and never repeated
ws.onmessage = async (event) => {
  const message = JSON.parse(String(event.data)) as OtcServerRfqMessage;
  if ('type' in message && message.type === 'auth_challenge') {
    const authenticate = await otcClient.signQuoteAuth({
      id: 1,
      challenge: message,
      chainId: 57073,
      subaccountOwner,
      subaccountName: 'default',
      signer: 'linkedSigner',
      signerAddress: linkedSignerAddress,
    });
    ws.send(JSON.stringify(authenticate));
    return;
  }
  if ('result' in message && message.id === 1 && message.result) {
    // message.result: { owner, sender, signer, expires_at_ms }. Subscribe now.
    ws.send(JSON.stringify(buildOtcRfqSubscriptionMessage('subscribe', { id: 2, streams })));
  }
};
```

`signQuoteAuth` signs the EIP-712 message
`OtcQuoteAuth(bytes32 sender,bytes32 nonce,uint64 expiration)` under the domain
`{ name: 'Nado OTC', version: '0.0.1', chainId, verifyingContract: zeroAddress }`. The
signature only lets that one socket read the owner's quotes. It cannot place or authorize trades.

- `signer` is `'linkedSigner'` or `'wallet'`, and `signerAddress` is the address the caller
  expects to sign. There is no default and no fallback: an unnamed signer, or a removed or
  replaced linked signer, throws `OtcQuoteAuthError` (`invalid_signer`, `signer_unavailable`,
  `signer_mismatch`) instead of prompting the wallet.
- `id` must be a non-negative safe integer, or `invalid_request_id` is thrown before signing.
- The owner must be a real address. The zero address and the public wallet throw
  `invalid_sender`.
- The challenge is checked before signing: exactly `type`, a 32-byte hex `nonce` and a numeric
  `expiration` one hour ahead, within 120 seconds either way. Anything else, including an extra
  field, throws `OtcQuoteAuthError` (`invalid_challenge`, `challenge_expiration_out_of_range`).
- The signature must be 65 bytes with a recovery value of 0, 1, 27 or 28. A contract wallet's
  wrapped signature throws `invalid_signature`.
- Authenticate once per socket, within 120 seconds of opening it and before any `subscribe`. A
  rejection has `result: null` and an `error`. After a failed first proof (`auth_invalid`,
  `auth_unavailable`) the service closes the socket. A repeated `authenticate` on an
  authenticated socket gets `already_authenticated`; the socket stays open with its identity and
  subscriptions unchanged.
- The service closes with policy code 1008 and reason `auth_expired` or `auth_revoked` when the
  authentication ends.
- A reconnect gets a new challenge. A signature is never valid on another socket.

To sign elsewhere, use `validateOtcAuthChallenge`, `validateOtcQuoteAuthRequestId`,
`validateOtcQuoteAuthSender`, `getOtcQuoteAuthTypedData` and `buildOtcQuoteAuthMessage`.

`buildOtcRfqWsUrl` takes a URL without a query or fragment and an optional `builderId` in the
`u16` range; anything else throws `invalid_ws_url` or `invalid_builder_id`.

### Cookie login (deprecated)

`login`, `getAuthNonce`, `verifyAuth` and `buildOtcSiweMessage` are the earlier cookie session
for sockets opened without an `auth` mode. Browsers that block cross-site cookies drop that
session, so new integrations should use `auth=typed`. These methods remain until the service
retires `/v1/auth/*`.

## Quotes

`subscribe` and `unsubscribe` manage quote streams. Pass `streams`, 1–100 entries applied
atomically; the service rejects a singular `stream`. `unsubscribe` repeats the same stream
fields. `wallet` is a 20-byte address.
Socket messages use the server types directly.

```ts
import {
  buildOtcRfqSubscriptionMessage,
  OTC_RFQ_WS_CLIENT_ENDPOINTS,
  OtcServerRfqMessage,
} from '@nadohq/otc-client';

const ws = new WebSocket(OTC_RFQ_WS_CLIENT_ENDPOINTS.inkMainnet);

ws.onopen = () => {
  ws.send(
    JSON.stringify(
      buildOtcRfqSubscriptionMessage('subscribe', {
        id: 1,
        streams: [
          {
            type: 'quote',
            productId: 2,
            pricerId,
            wallet,
            size: '-1000000000000000000',
            sizeUnit: 'base',
          },
        ],
      }),
    ),
  );
};

ws.onmessage = (event) => {
  const message = JSON.parse(String(event.data)) as OtcServerRfqMessage;
  if ('type' in message && message.type === 'quote_batch') {
    for (const quote of message.quotes) {
      if (quote.status === 'available' && quote.price_x18) {
        // quote.price_x18, quote.valid_until_ms, quote.base_size
      }
    }
  }
};
```

A subscription ack has `result: null` and sets `error` when the server rejected that request. A
`quote_batch` follows a successful subscribe. `status: 'available'` carries `price_x18`,
`valid_until_ms`, and `base_size`. `status: 'unavailable'` does not.

## Execution responses

`execute` and `getExecutionStatus` return the JSON body for success, failure, and
`pending_resolution`, including non-200 refusals. Branch on `status` and `recovery_action`.
`getReady` reports whether a route's quote and deal coverage overlap.

The body is checked against its endpoint and HTTP status before it is returned:

- HTTP 200 is an execution record. It carries the request's `deal_id` and a `taker_digest`
  (the request's own, on a status read) and one of the three statuses. A `success` carries no
  error or recovery fields. A `failure` or `pending_resolution` carries no `settlement_id`.
- HTTP 400, 409, 429 and 503, and 404 on a status read, are refusals before a record was read:
  a `failure` with `error` and `error_code`, and no `deal_id`, `taker_digest` or
  `settlement_id`. `EXECUTION_NOT_FOUND` is only a 404 on a status read, and
  `EXECUTION_IN_PROGRESS` is only a 409.
- HTTP 403 is only the browser verification refusal below, on `execute`.
- A `recovery_action` the client does not know is returned as it is. Treat it as an unknown
  outcome, never as a final failure.
- Anything else throws `OtcResponseError` and is never returned as a result:

  | `code` | Meaning |
  | --- | --- |
  | `transport` | No HTTP response. |
  | `timeout` | No response within `timeoutMs`. |
  | `malformed_response` | Not the documented body for that endpoint and HTTP status, e.g. an HTML page or an unrelated 403. |
  | `execution_mismatch` | A record for another `deal_id` or `taker_digest`. |
  | `unexpected_status` | `getRfqStatus` or `getAdmission` got an HTTP status it does not document. |

  The error has `code` and, when there was a response, `httpStatus`. It never carries the
  request, its headers or the response body.

After `execute` throws, the order may or may not have been accepted. Read the original
`dealId` and digest with `getExecutionStatus`; do not submit again. A status read that throws
or returns `EXECUTION_NOT_FOUND` proves nothing about the deal either.

`execute`, `getExecutionStatus`, `getRfqStatus` and `getAdmission` take an optional `timeoutMs`,
a whole number from 1 to `OTC_MAX_REQUEST_TIMEOUT_MS` (10 minutes). Giving up on an `execute`
does not cancel it.

A malformed `timeoutMs` or `admissionTicket` throws `OtcRequestError` (`invalid_timeout`,
`invalid_admission_ticket`) and nothing is sent.

## Browser verification

The service can require browsers to pass a Turnstile check before they read quotes or
execute. Clients on an approved network are exempt.

```ts
const status = await otc.getRfqStatus();
// { public_quotes_enabled, browser_verification_enabled,
//   browser_verification_required, turnstile_sitekey }

if (status.browser_verification_required) {
  // Render Turnstile with status.turnstile_sitekey and action 'otc_admission', then:
  const admission = await otc.getAdmission({ token });
  if (admission.status === 'admitted') {
    // admission.ticket, admission.expiresAtMs
  }
}
```

`getAdmission` returns one of:

- `{ status: 'admitted', ticket, expiresAtMs }`. The ticket is `v1.<expires_at_ms>.<mac>` and
  `expiresAtMs` is the expiration it states; any other body throws `malformed_response`. Only
  the service can tell whether a ticket is authentic.
- `{ status: 'not_required' }`: no ticket is needed now. This grants nothing for later.
- `{ status: 'rejected', error, retryAfterMs? }`, where `error` is `invalid_request`,
  `verification_failed`, `rate_limited` or `verification_unavailable`. A token is single use,
  so verify again before another exchange. `retryAfterMs` is set only when the service sent a
  whole number of seconds that fits a safe integer of milliseconds.

Present the ticket in two places, and nowhere else:

- **Quote socket.** Where verification is required, `admit` is the first message, before
  `authenticate` and `subscribe`. Keep the `auth_challenge` a typed socket sends on open, and
  answer it after the admit ack.

  ```ts
  ws.send(JSON.stringify(buildOtcRfqAdmitMessage({ id: 1, ticket })));
  // Ack: { id: 1, result: null }. With `error`, or without a valid ticket within 5 seconds,
  // the service closes with 1008 `browser_verification_required`.
  ```

  The service also closes an open socket with that reason when verification becomes required
  or its ticket expires. An `admit` that was not needed is acknowledged and grants nothing.
  `buildOtcRfqAdmitMessage` throws on a request ID that is not a non-negative safe integer
  (`OtcQuoteAuthError`, `invalid_request_id`) or a ticket of another shape (`OtcRequestError`).

- **Execution.** Pass it to that one call:

  ```ts
  const result = await otc.execute({ dealId, taker, pricerId, admissionTicket: ticket });
  ```

  It is sent as the `x-otc-admission` header of that request only. The client never stores
  it, and status reads need none.

Without a valid ticket, `execute` returns the HTTP 403 refusal
`error_code: OTC_ERROR_CODES.BROWSER_VERIFICATION_REQUIRED` (70029), with
`recovery_action: 'wait'`. The client returns it only when the response is exactly that
refusal, with no other field, so it means this request was not accepted. It says nothing about an earlier attempt
with the same `dealId`: if one may have been sent, read its status. Either way the order is
not resent; get a new ticket and let the user decide again.
