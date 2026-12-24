# `@nadohq/otc-client`

HTTP client for the Nado OTC service. Submits an already-signed fill-or-kill taker order,
reads that execution back, and builds quote subscriptions. No bearer token and no wallet client.

The caller opens the quote WebSocket. A quote can prefill a form; `execute` does not
require one.

`OTC_CLIENT_ENDPOINTS` and `OTC_RFQ_WS_CLIENT_ENDPOINTS` are the browser hosts. On mainnet they
only serve `execute` and the quote socket to a browser on the web app's own origin.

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

## Private quote login

Quotes keyed by an owner address need a session while `owner_auth_enabled` is on. Quotes keyed by
the public wallet `0xfffffffffffffffffffffffffffffffffffffffe` never do. The session is an HttpOnly
cookie the browser keeps; open a new quote socket after logging in, since a socket keeps whatever
session it had at its handshake.

`login` signs in the wallet client's owner for a subaccount, with the linked signer or the
wallet itself, like the other clients. Throws on a non-200.

```ts
const session = await otcClient.login({
  domain: 'testnet.nado.xyz',
  uri: 'https://testnet.nado.xyz',
  chainId: 763373,
  subaccountName: 'default',
});
```

To sign elsewhere, `getAuthNonce`, `buildOtcSiweMessage` and `verifyAuth` are the three steps.

The login routes only admit approved web origins, so they can be called from a browser page
on one of those origins.

## Quotes

`subscribe` and `unsubscribe` are the only RFQ methods. Pass `streams`, 1–100 entries applied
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

An ack has `result: null` and sets `error` when the server rejected that request. A
`quote_batch` follows a successful subscribe. `status: 'available'` carries `price_x18`,
`valid_until_ms`, and `base_size`. `status: 'unavailable'` does not.

`execute` and `getExecutionStatus` return the JSON body for success, failure, and
`pending_resolution`, including non-200 admission responses. Branch on `status` and
`recovery_action`, not the HTTP code. `getReady` reports whether a route's quote and deal
coverage overlap. `getMarkets` lists the products each route has declared. In a browser,
`getRequiresCloudflareAuth` says whether the page must first pass the challenge at `/challenge`
on the OTC host.
