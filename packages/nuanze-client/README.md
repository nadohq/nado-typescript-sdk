# `@nadohq/nuanze-client`

HTTP client for the Nuanze public analytics API. Serves markets, wallets, trades, candles, collateral flows,
positioning, lifetime-PnL wallet cohorts, and globally ranked current open positions. Read-only and
credential-free, so unlike the other service clients it takes no wallet client or linked signer. Leaderboard
lookups take explicit public identifiers and require no authentication: collection viewer lookups take a
wallet address (`getLeaderboard` `viewAs`) or bytes32 subaccount hex (`getSubaccountLeaderboard` and
`getFollowedLeaderboard` `viewAs`), while dedicated point reads (`getWalletLeaderboardPosition`,
`getSubaccountLeaderboardPosition`, `getFollowedLeaderboardPosition`) fetch one rank by path identifier.

[Full SDK Documentation](https://nadohq.github.io/nado-typescript-sdk/index.html)

## Usage

```ts
import { NuanzeClient, NUANZE_CLIENT_ENDPOINTS } from '@nadohq/nuanze-client';

const nuanze = new NuanzeClient({
  url: NUANZE_CLIENT_ENDPOINTS.inkMainnet,
});

const { markets, asOf } = await nuanze.getMarkets({ venue: 'perp' });
```

It is also available on a `NadoClient` context, configured from the chain env like the other service clients:

```ts
const markets = await nadoClient.context.nuanzeClient.getMarkets();
```

Nuanze runs a single public deployment that serves mainnet data, so every entry in
`NUANZE_CLIENT_ENDPOINTS` points at the same host.

### Market selectors

Scoped market methods (`getMarketByTicker`, `getMarketTrades`, `getMarketCandles`,
`getMarketPositioning`, and `getMarketPositions`) require at least `ticker` or `productId`. When
both are supplied, `productId` is used for the path segment and `ticker` is ignored.

```ts
// Ticker only (case-insensitive; canonical ticker or legacy symbol)
const eth = await nuanze.getMarketByTicker({ ticker: 'ETH' });

// Product ID only
const ethPerp = await nuanze.getMarketByTicker({ productId: 4 });

// Both: productId wins; ticker is ignored (BTC here is only illustrative)
const candles = await nuanze.getMarketCandles({
  ticker: 'BTC',
  productId: 4,
  interval: '1h',
});
```

## API Surface

Each method maps one-to-one onto a public GET operation:

- `getNews`
- `getMarkets`
- `getMarketByTicker`
- `getFundingRates`
- `getLeaderboard`
- `getWalletLeaderboardPosition`
- `getSubaccountLeaderboard`
- `getSubaccountLeaderboardPosition`
- `getSubaccountStats`
- `getPlatformSummary`
- `getCohorts`
- `getFollowedLeaderboard`
- `getFollowedLeaderboardPosition`
- `getWalletSummary`
- `getWalletPositions`
- `getMarketTrades`
- `getMarketCandles`
- `getWalletTrades`
- `getWalletPnl`
- `getWalletPnlSeries`
- `getCollateralFlows`
- `getCollateralFlowSummary`
- `getCollateralFlowSeries`
- `getMarketPositioning`
- `getMarketPositions`
- `getOpenPositions`

Decimal fields are mapped to `BigNumber`; timestamps stay UTC ISO 8601 strings, matching the API contract.

### Market value and sorting

Every market from `getMarkets` and `getMarketByTicker` carries `marketValue`, the USD value of its underlying
asset as `{ kind, usd, asOf }`, or null for commodities, FX, stablecoins, and unmapped assets. `kind` is
`marketCap` (perps and xStock wrappers carry the company's, wrapped crypto the coin's), `aum` for ETFs and index
products, or `privateValuation` for the last priced private round of a pre-IPO name. Several markets can share one
underlying and carry the same value, so never sum `usd` across markets.

`getMarkets` accepts `sortBy` (`productId`, `marketValue`, `volume24h`, `openInterest`, or `priceChange24hPct`;
default `productId`) and `sortDirection`. When `sortDirection` is omitted the server picks it per key (`asc` for
`productId`, `desc` otherwise); the SDK never fills one in. Markets with a null key always come last, and ties break
on `productId` ascending.

`getOpenPositions` accepts `sortBy: 'pnl'` (default, signed unrealized PnL) or `'notional'` (absolute USD notional),
with `sortDirection` applied to the chosen key. Cursors are bound to a non-default `sortBy`, so keep the same `sortBy`
on every page.

### Market positions: sorting, filters, and count

`getMarketPositions` accepts `sortBy` (`notional`, the default, `pnl`, `amount`, `entryPrice`, `entryDistance`,
`margin`, or `liquidationPrice`; `NUANZE_MARKET_POSITION_SORT_BYS`) with `sortDirection`. Legs that have no value for
the chosen key come last in both directions. `entryDistance` is `|entryPrice - oraclePrice| / oraclePrice`, so
ascending lists the legs entered closest to the current price first.

Each leg carries `pnlBase`, the USD amount the Nado app's Positions tab divides unrealized PnL by: the entry cost
before leverage for a cross leg, the net margin transferred for an isolated one. `upnl.div(pnlBase)` is the PnL
fraction shown there. It is null when that amount is zero, and on an isolated leg until its margin is indexed.

Filters combine with AND, and the SDK sends only the ones you supply:

- `side`: `long` or `short`
- `pnl`: `profit` (unrealized PnL above zero) or `loss` (below zero), compared before `upnl` is rounded to cents
- `minEntryPrice` / `maxEntryPrice`: inclusive entry price bounds, legs without an entry price never match
- `minNotional`: inclusive floor on absolute USD notional
- `search`: case-insensitive part of the wallet address, username, or display name
- `followedBy`: subaccount hex, keeps legs of the subaccounts it follows
- `cohort`: lifetime-PnL cohort of the leg's wallet (`NUANZE_COHORT_KEYS`)
- `leaderboardMaxRank` with optional `leaderboardTimeframe` (default `30d`): keeps legs of subaccounts whose
  `globalRank` on that leaderboard is at most the given rank, up to 1000

`totalCount` is the number of legs behind the active filters and is returned on every page. Each leg carries
`liquidationPrice` and `cohort`. `liquidationPrice` is an estimate: the price of this market at which the leg's
maintenance health reaches zero while every other balance of the subaccount stays where it is. It is null when it
cannot be estimated, for a long that survives a fall to zero, and for a short whose level is ten times the oracle
price or more. Cursors are bound to every filter supplied, so keep them unchanged while paginating.

```ts
const longsInProfit = await nuanze.getMarketPositions({
  ticker: 'BTC',
  side: 'long',
  pnl: 'profit',
  minNotional: 100_000,
  sortBy: 'liquidationPrice',
  sortDirection: 'desc',
});
console.log(longsInProfit.totalCount, longsInProfit.positions[0]?.liquidationPrice?.toFixed());
```

### Private Mode positions

`getOpenPositions` and `getMarketPositions` exclude legs owned by Private Mode subaccounts unless you pass
`includePrivate: true`; the filter applies to both `positions` and `dataUpdatedAt`, and a leg whose subaccount never
synced identity counts as public. The SDK sends `includePrivate` only when you supply it. Cursors are bound to
`includePrivate` as well as to the sort, so keep every filter unchanged while paginating: the server rejects a cursor
reused with different values with `CURSOR_FILTER_MISMATCH`.

```ts
const { markets } = await nuanze.getMarkets({ sortBy: 'marketValue' });
const largest = markets[0]?.marketValue; // { kind: 'marketCap', usd: BigNumber, asOf: '...' } | null

const page = await nuanze.getOpenPositions({ sortBy: 'notional', limit: 20 });
if (page.nextCursor) {
  // Keep sortBy: the cursor is bound to it.
  const next = await nuanze.getOpenPositions({
    sortBy: 'notional',
    limit: 20,
    cursor: page.nextCursor,
  });
}
```
All leaderboard collections accept an optional `viewAs` viewer selector: `getLeaderboard` takes an EVM address
and returns the wallet's full row plus rank as `viewer`; `getSubaccountLeaderboard` and `getFollowedLeaderboard`
take a bytes32 subaccount hex and return `{ filteredRank, item }` as `viewer`. A `viewer` is null when `viewAs` is
omitted or has no source row (for the followed leaderboard: when the follower does not actively follow it).
For subaccounts, privacy, trading, and username-claim filters define the filtered-rank population without removing
an existing full item or its `globalRank`; exclusion sets only `filteredRank` to null. On the followed leaderboard
`filteredRank` counts only the follower's filter-passing followed subaccounts, while `globalRank` stays global.
Every subaccount and followed leaderboard item also carries its own `filteredRank` next to `globalRank`: on collection
rows it is the position under the active filters, counted across cursor pages rather than within one page, and on a
`viewer` or position `item` it equals the enclosing `filteredRank`.

The dedicated point reads coexist with `viewAs`: `getWalletLeaderboardPosition({ address })` GETs
`/leaderboard/wallets/{address}`, `getSubaccountLeaderboardPosition({ subaccountHex })` GETs
`/leaderboard/subaccounts/{subaccountHex}`, and `getFollowedLeaderboardPosition({ subaccountHex, viewAs })` GETs
`/wallets/leaderboard/followed/{viewAs}` scoped to the `subaccountHex` follower, each returning the same row shape
without pagination. Use a point read when only one rank is needed; use `viewAs` for an inline lookup scoped to a
ranked page. Position `item` is null only when no leaderboard source row exists for the identifier, and a
filter-excluded subaccount keeps its full item (including `globalRank`) with `filteredRank` null.

```ts
const board = await nuanze.getLeaderboard({
  timeframe: '30d',
  limit: 10,
  viewAs: '0x1234567890123456789012345678901234567890',
});
if (board.viewer) {
  console.log(board.viewer.rank, board.viewer.accountPnl.toFixed());
}

const subs = await nuanze.getSubaccountLeaderboard({
  timeframe: '30d',
  viewAs: '0x1234...0012',
});
if (subs.viewer) {
  console.log(subs.viewer.filteredRank, subs.viewer.item?.globalRank);
}

const position = await nuanze.getWalletLeaderboardPosition({
  address: '0x1234567890123456789012345678901234567890',
  timeframe: '30d',
});
if (position.item) {
  console.log(position.item.rank, position.item.accountPnl.toFixed());
}

const subPosition = await nuanze.getSubaccountLeaderboardPosition({
  subaccountHex: '0x1234...0012',
  timeframe: '30d',
});
if (subPosition.item) {
  console.log(subPosition.filteredRank, subPosition.item.globalRank);
}

const followedPosition = await nuanze.getFollowedLeaderboardPosition({
  subaccountHex: '0xabcd...0000', // follower
  viewAs: '0x1234...0012', // followed subaccount to position
  timeframe: '30d',
});
if (followedPosition.item) {
  console.log(followedPosition.filteredRank, followedPosition.item.globalRank);
}
```

### Trading style

`tradingStyle` says how a subaccount trades, judged by how long it held its perpetual positions over the last 90
days: `hft`, `scalper`, `day_trader`, `swing_trader`, `position_trader`, or `vibe_trader` (`NUANZE_TRADING_STYLES`).
It is null when no label applies: fewer than 5 counted positions, or no close in the last 30 days and no open
position. The label never follows `timeframe` and is recomputed about every six hours.

It is returned on every `getSubaccountLeaderboard` and `getFollowedLeaderboard` item (including `viewer` and
position items), on `getSubaccountStats` together with `tradingStyleBreakdown` (the hold-time counts behind the
label), and on every `getMarketPositions` and `getOpenPositions` leg, where it is the label of the leg's parent
subaccount.

`getSubaccountLeaderboard`, `getSubaccountLeaderboardPosition`, `getFollowedLeaderboard`, and
`getFollowedLeaderboardPosition` also accept `tradingStyle` as a filter. It counts as one of the active filters:
`filteredRank`, and `totalCount` where the response has one, then count within the label, `globalRank` stays
filter-independent, and cursors are bound to it.

Every `getSubaccountLeaderboard` and `getFollowedLeaderboard` response also carries `tradingStyleCounts`: the
number of subaccounts per label, each equal to what the same request lists with that `tradingStyle` (its
`totalCount` on `getSubaccountLeaderboard`). The counts follow `timeframe` and the `include*` filters and ignore
the request's own `tradingStyle`, so one call sizes every label whichever one is selected. Subaccounts with no
label are in none of the counts.

```ts
const scalpers = await nuanze.getSubaccountLeaderboard({
  timeframe: '30d',
  tradingStyle: 'scalper',
});
console.log(scalpers.totalCount, scalpers.items[0]?.filteredRank);
// The size of every style, from the same response.
console.log(scalpers.tradingStyleCounts.day_trader);

const followedScalpers = await nuanze.getFollowedLeaderboard({
  subaccountHex: '0x1234...0012',
  timeframe: '30d',
  tradingStyle: 'scalper',
});
console.log(followedScalpers.tradingStyleCounts.scalper);

const stats = await nuanze.getSubaccountStats({
  subaccountHex: '0x1234...0012',
});
console.log(stats.tradingStyle, stats.tradingStyleBreakdown?.holdTimeBuckets);
```

### Win rate by window

`getWalletSummary` returns `windowWins`, `windowLosses`, and `windowWinRate` for the requested `pnlWindow` next to
the lifetime `wins`, `losses`, and `winRate`. The window uses the same day bounds as the leaderboards, so the
figures agree with the leaderboard row for the same timeframe. `windowWinRate` is null when the window holds no
decided close.

## Errors

Failures arrive as `NuanzeServerFailureError`, carrying `errorCode` (comparable against
`NUANZE_ERROR_CODES`), `httpStatus`, and the `requestId` to quote when reporting the failure.

## License

ISC
