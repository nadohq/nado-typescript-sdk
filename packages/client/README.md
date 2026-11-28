# `@nadohq/client`

The main entry point for the Nado TypeScript SDK. Composes the engine, indexer, trigger, mobile, and shared packages into a single `NadoClient` with domain-specific APIs for market data, trading, collateral management, and real-time subscriptions.

[Full SDK Documentation](https://nadohq.github.io/nado-typescript-sdk/index.html)

## Installation

```bash
npm install @nadohq/client viem bignumber.js
# or
yarn add @nadohq/client viem bignumber.js
```

`viem` and `bignumber.js` are peer dependencies and must be installed separately.

## Quick Start

```ts
import { createNadoClient } from '@nadohq/client';
import { createPublicClient, createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { ink } from 'viem/chains';

const account = privateKeyToAccount('0x...');

const publicClient = createPublicClient({
  chain: ink,
  transport: http(),
});

const walletClient = createWalletClient({
  account,
  chain: ink,
  transport: http(),
});

const client = createNadoClient(
  { chainEnv: 'inkMainnet' },
  {
    publicClient,
    walletClient,
  },
);

// Query all markets
const markets = await client.market.getAllMarkets();

// Place a perp order
await client.market.placeOrder({
  /* order params */
});

// Get subaccount summary
const summary = await client.subaccount.getSummary({
  /* subaccount params */
});
```

## API Overview

The `NadoClient` exposes five domain APIs:

| API | Description |
| --- | --- |
| `client.market` | Market data, order placement & cancellation, trigger orders, liquidity, prices, candlesticks |
| `client.subaccount` | Subaccount summaries, isolated positions, fee rates, linked signers, referrals, liquidation |
| `client.spot` | Deposits, withdrawals, token allowances, quote transfers, Tips, NLP mint/burn |
| `client.perp` | Perp-specific price queries |
| `client.ws` | WebSocket query, execute, and subscription message builders |

## Sending a Tip

`client.spot.sendTip` resolves the recipient DDA, requests one owner signature and submits the withdrawal once
through Mobile. It returns the `MobileSubmitTipResult` receipt directly.
`amount` is the net recipient amount in native USDT0 units (six decimals); `maxFeeX18` is the separately confirmed
fee ceiling in x18 units. The connected owner wallet signs the withdrawal even when a linked signer is configured.

```ts
import { addDecimals } from '@nadohq/client';

const receipt = await client.spot.sendTip({
  subaccountName: 'default',
  recipientSubaccount,
  amount: addDecimals('5', 6),
  backgroundId: 'tip-plain',
  visibility: 'private',
  maxFeeX18: confirmedFeeX18,
});
```

When the call resolves with a progressing or completed Tip, show the receipt and its current status. A resolved
receipt with `tipStatus: 'failed'`, including `processingReason: 'FEE_TOO_LOW'`, should be shown as failed.
To send again after a failed receipt, obtain a fresh fee quote and explicit user confirmation, then call
`sendTip` with fresh inputs. This requests a new owner signature and creates a new Tip.

If the call throws any error, direct the user to Tip history and do not resend automatically. An absent history
record does not prove that the original submission was not accepted. Sending again while its outcome is unknown
can create a second Tip.

Optional sender and signing fields use the same defaults as `withdrawV2`; explicit overrides are passed through.
A zero recipient DDA is rejected before owner signing because a zero withdrawal destination sends funds to the owner.

The helper retains no signed request or pending state and never retries or raises a fee cap automatically.

## Re-exports

This package re-exports everything from the underlying packages, so most apps only need to depend on `@nadohq/client`:

- `@nadohq/engine-client`
- `@nadohq/indexer-client`
- `@nadohq/trigger-client`
- `@nadohq/mobile-client`
- `@nadohq/shared`

## Advanced: Custom Endpoints

Pass endpoints explicitly instead of a `chainEnv` to connect to custom endpoints:

```ts
const client = createNadoClient(
  {
    contractAddresses: { ... },
    engineEndpoint: 'https://...',
    indexerEndpoint: 'https://...',
    rewardsEndpoint: 'https://...', // optional
    triggerEndpoint: 'https://...',
    mobileEndpoint: 'https://...',
    nuanzeEndpoint: 'https://...',
  },
  { publicClient, walletClient },
);
```

## License

ISC
