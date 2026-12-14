# `@nadohq/otc-client`

HTTP client for the Nado OTC service. Submits an already-signed fill-or-kill taker order,
reads that execution back, and builds quote subscriptions and quote authentication. No bearer
token; a wallet client is only needed to read private quotes.

The caller opens the quote WebSocket. A quote can prefill a form; `execute` does not
require one.

[Full SDK Documentation](https://nadohq.github.io/nado-typescript-sdk/index.html)

## Usage

```ts
import { OtcClient, OTC_CLIENT_ENDPOINTS } from '@nadohq/otc-client';

const otc = new OtcClient({ url: OTC_CLIENT_ENDPOINTS.inkMainnet });

const result = await otc.execute({
  dealId: crypto.randomUUID(),
  taker,
});

if (result.deal_id && result.taker_digest) {
  const status = await otc.getExecutionStatus({
    dealId: result.deal_id,
    takerDigest: result.taker_digest,
  });
}
```

A `failure` from admission has no digest, so there is nothing to poll. Poll an in-progress
failure once it includes `taker_digest`.

It is also available on a `NadoClient` context.

```ts
const result = await nadoClient.context.otcClient.execute({ dealId, taker });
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

`execute` and `getExecutionStatus` return the JSON body for success, failure, and
`pending_resolution`, including non-200 admission responses. Branch on `status` and
`recovery_action`, not the HTTP code. `getReady` reports whether a route's quote and deal
coverage overlap.
