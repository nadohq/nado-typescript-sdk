import BigNumber from 'bignumber.js';

/**
 * Every {@link NuanzeMarketVenue} the API can report, for callers that need the values at runtime
 * (validation, filters, UI enumeration).
 */
export const NUANZE_MARKET_VENUES = ['perp', 'spot'] as const;

/**
 * Venue a market is listed on. Perpetuals use even product IDs, spot markets odd ones.
 */
export type NuanzeMarketVenue = (typeof NUANZE_MARKET_VENUES)[number];

/**
 * Every {@link NuanzeMarketTradingStatus} the API can report, for callers that need the values at
 * runtime (validation, filters, UI enumeration).
 */
export const NUANZE_MARKET_TRADING_STATUSES = [
  'live',
  'notTradable',
  'reduceOnly',
  'postOnly',
  'softReduceOnly',
] as const;

/**
 * Normalized tradability state of a market. The API camelCases the engine's snake_case source values,
 * so `not_tradable` arrives as `notTradable`.
 */
export type NuanzeMarketTradingStatus =
  (typeof NUANZE_MARKET_TRADING_STATUSES)[number];

/**
 * Every {@link NuanzeNewsSentiment} the API can report.
 */
export const NUANZE_NEWS_SENTIMENTS = [
  'bearish',
  'bullish',
  'neutral',
] as const;

/**
 * Editorial sentiment of a published news story.
 */
export type NuanzeNewsSentiment = (typeof NUANZE_NEWS_SENTIMENTS)[number];

/**
 * Every {@link NuanzeNewsEventType} the API can report.
 */
export const NUANZE_NEWS_EVENT_TYPES = [
  'earnings',
  'guidance',
  'ma',
  'regulatory',
  'product',
  'analyst',
  'macro',
  'personnel',
  'legal',
  'other',
] as const;

/**
 * Editorial event classification of a published news story.
 */
export type NuanzeNewsEventType = (typeof NUANZE_NEWS_EVENT_TYPES)[number];

/**
 * Every {@link NuanzeNewsTier} the API can report.
 */
export const NUANZE_NEWS_TIERS = ['core', 'us', 'global'] as const;

/**
 * Geographic/priority tier of a published news story, or null when unassigned.
 */
export type NuanzeNewsTier = (typeof NUANZE_NEWS_TIERS)[number];

/**
 * Every {@link NuanzeNewsEntityRole} the API can report. Values are the wire strings; `read_across`
 * is not camelCased.
 */
export const NUANZE_NEWS_ENTITY_ROLES = ['subject', 'read_across'] as const;

/**
 * Role of a market entity on a news story.
 */
export type NuanzeNewsEntityRole = (typeof NUANZE_NEWS_ENTITY_ROLES)[number];

/**
 * Every {@link NuanzePnlWindow} the API can report.
 */
export const NUANZE_PNL_WINDOWS = ['24h', '7d', '30d', '90d', 'all'] as const;

/**
 * Account PnL lookback window.
 */
export type NuanzePnlWindow = (typeof NUANZE_PNL_WINDOWS)[number];

/**
 * Every {@link NuanzeLeaderboardTimeframe} the API can report.
 */
export const NUANZE_LEADERBOARD_TIMEFRAMES = [
  '24h',
  '7d',
  '30d',
  'all',
] as const;

/**
 * Leaderboard ranking window.
 */
export type NuanzeLeaderboardTimeframe =
  (typeof NUANZE_LEADERBOARD_TIMEFRAMES)[number];

/**
 * Every {@link NuanzePlatformWindow} the API can report.
 */
export const NUANZE_PLATFORM_WINDOWS = ['7d', '30d', '90d'] as const;

/**
 * Selected comparison window for platform activity aggregates.
 */
export type NuanzePlatformWindow = (typeof NUANZE_PLATFORM_WINDOWS)[number];

/**
 * Every {@link NuanzeFlowTimeframe} the API can report.
 */
export const NUANZE_FLOW_TIMEFRAMES = ['24h', '7d', '30d', 'all'] as const;

/**
 * Collateral-flow lookback window.
 */
export type NuanzeFlowTimeframe = (typeof NUANZE_FLOW_TIMEFRAMES)[number];

/**
 * Every {@link NuanzeFlowEventTypeFilter} the API accepts as a query filter.
 */
export const NUANZE_FLOW_EVENT_TYPE_FILTERS = [
  'all',
  'deposit',
  'withdrawal',
] as const;

/**
 * Collateral event type filter. `all` includes both deposits and withdrawals.
 */
export type NuanzeFlowEventTypeFilter =
  (typeof NUANZE_FLOW_EVENT_TYPE_FILTERS)[number];

/**
 * Every {@link NuanzeFlowEventType} a collateral event can have.
 */
export const NUANZE_FLOW_EVENT_TYPES = ['deposit', 'withdrawal'] as const;

/**
 * On-chain collateral event kind.
 */
export type NuanzeFlowEventType = (typeof NUANZE_FLOW_EVENT_TYPES)[number];

/**
 * Every {@link NuanzeFlowBucket} the API can report.
 */
export const NUANZE_FLOW_BUCKETS = ['hour', 'day'] as const;

/**
 * UTC bucket size for collateral flow series. Allowed pairs are 24h/hour, 7d/hour or day
 * (default hour), 30d/day, and all/day.
 */
export type NuanzeFlowBucket = (typeof NUANZE_FLOW_BUCKETS)[number];

/**
 * Every {@link NuanzeCandleInterval} the API can report.
 */
export const NUANZE_CANDLE_INTERVALS = ['1h', '4h', '1d'] as const;

/**
 * Candle bar interval. Source storage is 1h; 4h and 1d are UTC-aligned rollups.
 */
export type NuanzeCandleInterval = (typeof NUANZE_CANDLE_INTERVALS)[number];

/**
 * Every {@link NuanzeSeriesMetric} the API can report.
 */
export const NUANZE_SERIES_METRICS = ['pnl', 'equity', 'volume'] as const;

/**
 * Wallet series metric.
 */
export type NuanzeSeriesMetric = (typeof NUANZE_SERIES_METRICS)[number];

/**
 * Every {@link NuanzeCoverage} the API can report.
 */
export const NUANZE_COVERAGES = ['complete', 'partial'] as const;

/**
 * Whether a snapshot or window has full historical coverage.
 */
export type NuanzeCoverage = (typeof NUANZE_COVERAGES)[number];

/**
 * Every {@link NuanzePositionSide} the API can report.
 */
export const NUANZE_POSITION_SIDES = ['long', 'short'] as const;

/**
 * Direction of an open position.
 */
export type NuanzePositionSide = (typeof NUANZE_POSITION_SIDES)[number];

/**
 * Every {@link NuanzeTradeSide} the API can report.
 */
export const NUANZE_TRADE_SIDES = ['buy', 'sell'] as const;

/**
 * Aggressor side of a match.
 */
export type NuanzeTradeSide = (typeof NUANZE_TRADE_SIDES)[number];

/**
 * Every {@link NuanzeMarginKind} the API can report.
 */
export const NUANZE_MARGIN_KINDS = ['cross', 'isolated'] as const;

/**
 * Margin mode of a perpetual position leg.
 */
export type NuanzeMarginKind = (typeof NUANZE_MARGIN_KINDS)[number];

/**
 * Every field accepted for ordering market positions.
 */
export const NUANZE_MARKET_POSITION_SORT_BYS = [
  'notional',
  'pnl',
  'amount',
  'entryPrice',
  'entryDistance',
  'margin',
  'liquidationPrice',
] as const;

/**
 * Primary field used to order market positions. Notional and amount are compared by absolute value;
 * PnL remains signed. `entryPrice`, `margin` and `liquidationPrice` order by the fields of the same
 * name, with legs that have no value for the field last in both directions. `entryDistance` orders
 * by how far the entry price is from the current price, `|entryPrice - oraclePrice| / oraclePrice`
 * with the oracle price of the leg's latest snapshot; no field carries it, and every leg has a value
 * for it.
 */
export type NuanzeMarketPositionSortBy =
  (typeof NUANZE_MARKET_POSITION_SORT_BYS)[number];

/**
 * Every value accepted by the `pnl` filter of market positions.
 */
export const NUANZE_MARKET_POSITION_PNL_FILTERS = ['profit', 'loss'] as const;

/**
 * Unrealized PnL filter for market positions: `profit` keeps legs with `upnl` above zero, `loss`
 * those below zero. A leg at exactly zero passes neither. Compared against the unrounded `upnl`, so
 * a leg within half a cent of zero can come back with a `upnl` that rounds to zero.
 */
export type NuanzeMarketPositionPnlFilter =
  (typeof NUANZE_MARKET_POSITION_PNL_FILTERS)[number];

/**
 * Every direction accepted for ordering market positions.
 */
export const NUANZE_MARKET_POSITION_SORT_DIRECTIONS = ['asc', 'desc'] as const;

/**
 * Direction used to order market positions.
 */
export type NuanzeMarketPositionSortDirection =
  (typeof NUANZE_MARKET_POSITION_SORT_DIRECTIONS)[number];

/**
 * Every field accepted for ordering globally ranked open positions.
 */
export const NUANZE_OPEN_POSITION_SORT_BYS = ['pnl', 'notional'] as const;

/**
 * Primary field used to order globally ranked open positions. `pnl` (the default) is signed
 * unrealized PnL; `notional` is absolute USD notional.
 */
export type NuanzeOpenPositionSortBy =
  (typeof NUANZE_OPEN_POSITION_SORT_BYS)[number];

/**
 * Every direction accepted for globally ranked open positions.
 */
export const NUANZE_OPEN_POSITION_SORT_DIRECTIONS =
  NUANZE_MARKET_POSITION_SORT_DIRECTIONS;

/**
 * Direction applied to the chosen {@link NuanzeOpenPositionSortBy} key for globally ranked open
 * positions.
 */
export type NuanzeOpenPositionSortDirection =
  (typeof NUANZE_OPEN_POSITION_SORT_DIRECTIONS)[number];

/**
 * Every field accepted for ordering the market list.
 */
export const NUANZE_MARKET_SORT_BYS = [
  'productId',
  'marketValue',
  'volume24h',
  'openInterest',
  'priceChange24hPct',
] as const;

/**
 * Primary field used to order the market list. `productId` (the default) orders by public product
 * ID; `marketValue` by {@link NuanzeMarketValue.usd}; `volume24h`, `openInterest`, and
 * `priceChange24hPct` by the matching {@link NuanzeLatestTicker} field. Nulls always sort last
 * whatever the direction, and ties break on `productId` ascending.
 */
export type NuanzeMarketSortBy = (typeof NUANZE_MARKET_SORT_BYS)[number];

/**
 * Every direction accepted for ordering the market list.
 */
export const NUANZE_MARKET_SORT_DIRECTIONS =
  NUANZE_MARKET_POSITION_SORT_DIRECTIONS;

/**
 * Direction applied to the chosen {@link NuanzeMarketSortBy} key. When omitted, the server picks
 * it per key: `asc` for `productId`, `desc` for every other key.
 */
export type NuanzeMarketSortDirection =
  (typeof NUANZE_MARKET_SORT_DIRECTIONS)[number];

/**
 * Every {@link NuanzeMarketValueKind} the API can report.
 */
export const NUANZE_MARKET_VALUE_KINDS = [
  'marketCap',
  'aum',
  'privateValuation',
] as const;

/**
 * What {@link NuanzeMarketValue.usd} measures. `marketCap` is the market capitalization of the
 * underlying listed company or crypto asset, `aum` is assets under management of an ETF or index
 * product, and `privateValuation` is the last priced private round of a pre-IPO company.
 */
export type NuanzeMarketValueKind = (typeof NUANZE_MARKET_VALUE_KINDS)[number];

/**
 * Every {@link NuanzePositioningGroupBy} the API can report.
 */
export const NUANZE_POSITIONING_GROUP_BYS = [
  'side',
  'cohort',
  'notionalBucket',
] as const;

/**
 * Positioning cell grouping.
 */
export type NuanzePositioningGroupBy =
  (typeof NUANZE_POSITIONING_GROUP_BYS)[number];

/**
 * Every {@link NuanzeMinPositionUsd} the API accepts. Values are USD threshold strings, not numbers.
 */
export const NUANZE_MIN_POSITION_USDS = [
  '10',
  '100',
  '1000',
  '10000',
  '100000',
] as const;

/**
 * Fixed USD inclusion threshold. Qualification is strictly `abs(netNotional) > minPositionUsd`.
 */
export type NuanzeMinPositionUsd = (typeof NUANZE_MIN_POSITION_USDS)[number];

/**
 * Every {@link NuanzeCohortKey} the API can report. Values are the wire strings.
 */
export const NUANZE_COHORT_KEYS = [
  'extremely_profitable',
  'very_profitable',
  'profitable',
  'unprofitable',
  'very_unprofitable',
  'rekt',
] as const;

/**
 * Lifetime account PnL wallet cohort, used by positioning cells and `GET /cohorts`.
 */
export type NuanzeCohortKey = (typeof NUANZE_COHORT_KEYS)[number];

/**
 * Every {@link NuanzePointsTier} the API can report: 1 Breeze, 2 Gust, 3 Wind, 4 Storm, and
 * 5 Tornado.
 */
export const NUANZE_POINTS_TIERS = [1, 2, 3, 4, 5] as const;

/**
 * Nado Points tier, from 1 Breeze to 5 Tornado.
 */
export type NuanzePointsTier = (typeof NUANZE_POINTS_TIERS)[number];

/**
 * Every {@link NuanzeTradingStyle} the API can report. Values are the wire strings.
 */
export const NUANZE_TRADING_STYLES = [
  'hft',
  'scalper',
  'day_trader',
  'swing_trader',
  'position_trader',
  'vibe_trader',
] as const;

/**
 * How a subaccount trades, judged by how long it held its perpetual positions over the last 90
 * days. One closed position counts once, a long-to-short flip is a close plus a new position, and
 * isolated positions count under their parent subaccount. A position still open counts by its age
 * so far, except very recent or very small ones. A style needs more than half of the counted
 * positions: `scalper` held under 1 hour, `day_trader` 1 to 48 hours, `swing_trader` 48 hours to
 * 14 days, `position_trader` over 14 days. `hft` is a scalper with more than half held under 2
 * minutes and at least 600 positions closed in the window. `vibe_trader` means no style reaches
 * half. A subaccount with fewer than 5 counted positions, or with no close in the last 30 days and
 * no open position, has no label.
 */
export type NuanzeTradingStyle = (typeof NUANZE_TRADING_STYLES)[number];

/**
 * How many of a leaderboard's subaccounts carry each {@link NuanzeTradingStyle} label, with a key
 * for every label and `0` where none carries it. Subaccounts with no label are in none of the
 * counts.
 */
export type NuanzeTradingStyleCounts = Record<NuanzeTradingStyle, number>;

/**
 * Every {@link NuanzeNotionalBucket} the API can report. Frozen USD ranges are small [10, 1000),
 * medium [1000, 10000), large [10000, 100000), and whale [100000, +infinity).
 */
export const NUANZE_NOTIONAL_BUCKETS = [
  'small',
  'medium',
  'large',
  'whale',
] as const;

/**
 * Notional-bucket key used by positioning cells.
 */
export type NuanzeNotionalBucket = (typeof NUANZE_NOTIONAL_BUCKETS)[number];

/**
 * Every {@link NuanzeFundamentalsSource} the API can report.
 */
export const NUANZE_FUNDAMENTALS_SOURCES = ['yahoo', 'coingecko'] as const;

/**
 * Provider that populated a fundamentals projection.
 */
export type NuanzeFundamentalsSource =
  (typeof NUANZE_FUNDAMENTALS_SOURCES)[number];

/**
 * Every {@link NuanzeSourceInterval} the API can report.
 */
export const NUANZE_SOURCE_INTERVALS = ['hour', 'day', 'mixed'] as const;

/**
 * Snapshot grain used for a wallet PnL window or series.
 */
export type NuanzeSourceInterval = (typeof NUANZE_SOURCE_INTERVALS)[number];

/**
 * Canonical market identity shared by market-derived objects. `productId` is unambiguous; ticker
 * is a case-insensitive display lookup.
 */
export interface NuanzeMarketIdentity {
  /** Public product ID. Perpetuals are even, spot markets odd. */
  productId: number;
  /** Venue-native symbol, for example `ETH-PERP`. */
  symbol: string;
  /** Canonical ticker, for example `ETH`. */
  ticker: string;
  /** Venue the product trades on. */
  venue: NuanzeMarketVenue;
}

/**
 * Latest price snapshot for a market. Every field is null until the first snapshot for that market
 * lands; prices refresh about every minute.
 */
export interface NuanzeLatestTicker {
  /** Mid price, or null when no quote is available. */
  midPrice: BigNumber | null;
  /** Best bid, or null when no quote is available. */
  bidPrice: BigNumber | null;
  /** Best ask, or null when no quote is available. */
  askPrice: BigNumber | null;
  /** Rolling 24-hour traded volume, or null when unknown. */
  volume24h: BigNumber | null;
  /** Open interest, or null when unknown. */
  openInterest: BigNumber | null;
  /** Rolling 24-hour price change in percent, or null when unknown. */
  priceChange24hPct: BigNumber | null;
  /** When the snapshot was taken, as a UTC ISO 8601 string. */
  updatedAt: string;
}

/**
 * Headline USD value of a market's underlying asset, for ranking markets by size. Several markets
 * can share one underlying and then carry the same value, so never sum `usd` across markets.
 */
export interface NuanzeMarketValue {
  /** What `usd` measures. */
  kind: NuanzeMarketValueKind;
  /** Value in US dollars, already normalized upstream. Positive. */
  usd: BigNumber;
  /**
   * As a UTC ISO 8601 string: the provider refresh time for `marketCap` and `aum` (refreshed every
   * 30-60 minutes), or the date of the priced round at 00:00 UTC for `privateValuation`.
   */
  asOf: string;
}

/**
 * A market listed on Nado, as served by Nuanze. Timestamps stay UTC ISO 8601 strings rather than
 * `Date`, matching the API contract.
 */
export interface NuanzeMarket extends NuanzeMarketIdentity {
  /** Normalized tradability state. */
  tradingStatus: NuanzeMarketTradingStatus;
  /** Minimum price step. */
  priceIncrement: BigNumber;
  /** Minimum size step. */
  sizeIncrement: BigNumber;
  /** Minimum order size. */
  minSize: BigNumber;
  /** Latest price snapshot, or null when none exists yet. */
  latest: NuanzeLatestTicker | null;
  /**
   * Signed perp trader-positioning skew, or null when unavailable. Spot markets always return
   * null.
   *
   * Of the qualifying open perpetual positions in this market, what share is long versus short?
   * Each qualifying owner/subaccount position counts as one, regardless of size. `0.5` means 75%
   * of those positions are long and 25% are short: `(long - short) / (long + short)`. Convert
   * with `longPct = (1 + skew) / 2`. It is not the long share of open interest, capital, or
   * volume — market-wide long and short notional are approximately equal by construction.
   *
   * Classification uses current account-snapshot rows at the owner/subaccount grain. Cross and
   * isolated legs on the same subaccount are one position; subaccounts of the same wallet are
   * not netted, so a hedge is counted on both sides. A row qualifies when `abs(notional) > $10`
   * (equality is excluded). Dust and flat rows drop out of that filter, so there is no separate
   * wallet-level net-flat pass.
   *
   * The value is a current-state snapshot with typical indexer latency of up to about one hour,
   * not a 24-hour or historical series. It does not consolidate sybil wallets or unique people,
   * and it is descriptive context rather than a trading signal.
   */
  skew: BigNumber | null;
  /**
   * When {@link NuanzeMarket.skew} was last calculated from the hourly account-snapshot pass, as
   * a UTC ISO 8601 string, or null when skew is unavailable.
   */
  skewUpdatedAt: string | null;
  /**
   * USD value of the market's underlying asset, or null for commodities, FX, stablecoins, and
   * assets with no mapped value.
   *
   * Perpetuals and tokenized xStock wrappers carry the company's market cap, and wrapped crypto
   * (for example KBTC or WETH) carries the underlying coin's. ETFs and index products report
   * `aum`, and pre-IPO names report the last priced private round as `privateValuation`.
   * Several markets can share one underlying and then carry the same value, so never sum `usd`
   * across markets.
   */
  marketValue: NuanzeMarketValue | null;
  /** When market metadata was last synced, as a UTC ISO 8601 string. */
  updatedAt: string;
}

/**
 * Latest funding observation for a perpetual.
 */
export interface NuanzeFundingObservation {
  /** Instantaneous funding rate. */
  rate: BigNumber;
  /** Annualized funding rate. */
  annualizedRate: BigNumber;
  /** When the observation was taken, as a UTC ISO 8601 string. */
  observedAt: string;
}

/**
 * Latest funding rate for an active perpetual market.
 */
export interface NuanzeFundingRate
  extends NuanzeMarketIdentity, NuanzeFundingObservation {}

/**
 * Market entity referenced by a published news story. No decimals.
 */
export interface NuanzeNewsEntity {
  /** Stable entity key. */
  key: string;
  /** Display name. */
  name: string;
  /** Whether the entity is the story subject or a read-across market. */
  role: NuanzeNewsEntityRole;
  /** Linked product ID, or null when the entity is not a listed market. */
  productId: number | null;
}

/**
 * Published editorial story. Raw ingestion, scoring, queue, and newsdesk fields are excluded.
 */
export interface NuanzeNewsStory {
  /** Story ID. */
  id: string;
  /** Short headline, or null when unpublished as a headline. */
  headline: string | null;
  /** Story title. */
  title: string;
  /** Short blurb, or null when absent. */
  blurb: string | null;
  /** Canonical story URL. */
  url: string;
  /** Publisher name, or null when unknown. */
  publisher: string | null;
  /** Publication time as a UTC ISO 8601 string, or null when unscheduled. */
  publishedAt: string | null;
  /** Thumbnail URL, or null when absent. */
  thumbnailUrl: string | null;
  /** Event classification, or null when unassigned. */
  eventType: NuanzeNewsEventType | null;
  /** Editorial sentiment. */
  sentiment: NuanzeNewsSentiment;
  /** Geographic/priority tier, or null when unassigned. */
  tier: NuanzeNewsTier | null;
  /** Number of contributing sources. */
  sourceCount: number;
  /** Public entity references only. */
  entities: NuanzeNewsEntity[];
}

/**
 * Nested key-data block of a fundamentals projection. Employee count stays an integer; every other
 * numeric field is a decimal.
 */
export interface NuanzeFundamentalsKeyData {
  /** Dividend yield, or null when unknown. */
  dividendYield: BigNumber | null;
  /** Employee count, or null when unknown. */
  employees: number | null;
  /** Enterprise value, or null when unknown. */
  enterpriseValue: BigNumber | null;
  /** Shares outstanding, or null when unknown. */
  sharesOutstanding: BigNumber | null;
  /** Beta, or null when unknown. */
  beta: BigNumber | null;
  /** 52-week high, or null when unknown. */
  fiftyTwoWeekHigh: BigNumber | null;
  /** 52-week low, or null when unknown. */
  fiftyTwoWeekLow: BigNumber | null;
  /** Volume, or null when unknown. */
  volume: BigNumber | null;
  /** Average volume, or null when unknown. */
  averageVolume: BigNumber | null;
  /** Circulating supply, or null when unknown. */
  circulatingSupply: BigNumber | null;
  /** Total supply, or null when unknown. */
  totalSupply: BigNumber | null;
  /** Max supply, or null when unknown. */
  maxSupply: BigNumber | null;
  /** Fully diluted valuation, or null when unknown. */
  fullyDilutedValuation: BigNumber | null;
  /** All-time high, or null when unknown. */
  ath: BigNumber | null;
  /** All-time low, or null when unknown. */
  atl: BigNumber | null;
  /** 24-hour high, or null when unknown. */
  high24h: BigNumber | null;
  /** 24-hour low, or null when unknown. */
  low24h: BigNumber | null;
}

/**
 * Valuation ratios of a fundamentals projection.
 */
export interface NuanzeFundamentalsValuation {
  /** Trailing P/E, or null when unknown. */
  trailingPE: BigNumber | null;
  /** Forward P/E, or null when unknown. */
  forwardPE: BigNumber | null;
  /** Price to book, or null when unknown. */
  priceToBook: BigNumber | null;
  /** Enterprise value to revenue, or null when unknown. */
  enterpriseToRevenue: BigNumber | null;
  /** Enterprise value to EBITDA, or null when unknown. */
  enterpriseToEbitda: BigNumber | null;
  /** Revenue, or null when unknown. */
  revenue: BigNumber | null;
  /** Profit margins, or null when unknown. */
  profitMargins: BigNumber | null;
}

/**
 * Performance returns of a fundamentals projection.
 */
export interface NuanzeFundamentalsPerformance {
  /** One-month return, or null when unknown. */
  oneMonth: BigNumber | null;
  /** Three-month return, or null when unknown. */
  threeMonth: BigNumber | null;
  /** Year-to-date return, or null when unknown. */
  ytd: BigNumber | null;
  /** One-year return, or null when unknown. */
  oneYear: BigNumber | null;
}

/**
 * Social/link fields of a fundamentals projection. No decimals.
 */
export interface NuanzeFundamentalsSocial {
  /** Website URL, or null when unknown. */
  website: string | null;
  /** X/Twitter URL, or null when unknown. */
  x: string | null;
  /** LinkedIn URL, or null when unknown. */
  linkedin: string | null;
}

/**
 * Approved stock/token fundamentals projection. The entire value is null when no row exists.
 */
export interface NuanzeStockFundamentals {
  /** Product the projection belongs to. */
  productId: number;
  /** Provider, or null when unknown. */
  source: NuanzeFundamentalsSource | null;
  /** Quote type, or null when unknown. */
  quoteType: string | null;
  /** Quote currency, or null when unknown. */
  currency: string | null;
  /** Display name, or null when unknown. */
  name: string | null;
  /** Description, or null when unknown. */
  description: string | null;
  /** Sector, or null when unknown. */
  sector: string | null;
  /** Industry, or null when unknown. */
  industry: string | null;
  /** Website URL, or null when unknown. */
  website: string | null;
  /** Employee count, or null when unknown. */
  employees: number | null;
  /** Market cap, or null when unknown. */
  marketCap: BigNumber | null;
  /** Nested key-data decimals. */
  keyData: NuanzeFundamentalsKeyData;
  /** Nested valuation decimals. */
  valuation: NuanzeFundamentalsValuation;
  /** Nested performance decimals. */
  performance: NuanzeFundamentalsPerformance;
  /** Nested social links. */
  social: NuanzeFundamentalsSocial;
  /** When the projection was last updated, as a UTC ISO 8601 string. */
  updatedAt: string;
}

/**
 * Per-component freshness timestamps on a resolved market detail.
 */
export interface NuanzeMarketComponentUpdatedAt {
  /** When market metadata was last synced. */
  market: string;
  /** When the latest ticker was last synced. */
  ticker: string;
  /** When funding was last observed, or null when absent. */
  funding: string | null;
  /** When fundamentals were last updated, or null when absent. */
  fundamentals: string | null;
  /** When related news was last updated, or null when absent. */
  news: string | null;
}

/**
 * Resolved market detail: list market fields plus venue resolution, funding, fundamentals, and
 * recent published news.
 */
export interface NuanzeMarketDetail extends NuanzeMarket {
  /** Primary product ID for the asset. */
  primaryProductId: number;
  /** Venues the asset currently lists on. */
  availableVenues: NuanzeMarketVenue[];
  /** Venue used when the request omitted one. */
  primaryVenue: NuanzeMarketVenue;
  /** Latest funding observation, or null for spot or when none exists. */
  funding: NuanzeFundingObservation | null;
  /** Fundamentals projection, or null when no row exists. */
  fundamentals: NuanzeStockFundamentals | null;
  /** Recent published stories, capped by `newsLimit`. */
  news: NuanzeNewsStory[];
  /** Mixed-source freshness timestamps. */
  componentUpdatedAt: NuanzeMarketComponentUpdatedAt;
}

/**
 * Per-subaccount row from `GET /wallets/leaderboard`. Untraded followed subaccounts are included
 * by default with null PnL/rank/name fields where unavailable, zero counts, and no products.
 */
export interface NuanzeFollowedLeaderboardItem {
  /**
   * Lowercase bytes32 subaccount hex (owner + name), the SDK `subaccountToHex` form.
   */
  subaccountHex: string;
  /** Canonical username, or null when the followed subaccount has not claimed one. */
  username: string | null;
  /** User-facing display name, or null when the followed subaccount has not claimed one. */
  displayName: string | null;
  /** Avatar image URL, or null when the followed subaccount has no synced identity or none set. */
  avatarUrl: string | null;
  /**
   * Equity-basis account PnL for the requested timeframe, or null when the subaccount
   * has no data in the window.
   */
  pnl: BigNumber | null;
  /** Close-derived win count. */
  wins: number;
  /** Close-derived loss count. */
  losses: number;
  /** Win rate, or null when there are no closed trades. */
  winRate: BigNumber | null;
  /** Perp fill count in the window. */
  trades: number;
  /** Traded product IDs, sorted by fill count descending. */
  productIds: number[];
  /** Number of distinct traded products. Equals `productIds.length`. */
  productCount: number;
  /**
   * Rank among all subaccounts by this timeframe's PnL (`1` = highest), or null when
   * the subaccount has no PnL in the window.
   */
  globalRank: number | null;
  /**
   * Position among the follower's followed subaccounts that pass the request's
   * `includeUntraded`, `includePrivate`, and `includeUnclaimed` filters, in collection order
   * (`1` = highest), counted across cursor pages rather than within one. Set on every
   * collection row; on a `viewer` or position item it equals the enclosing `filteredRank`, so it
   * is null when the filters exclude that subaccount.
   */
  filteredRank: number | null;
  /**
   * Perp plus spot volume in the timeframe, from the same account snapshots and window bounds as
   * `pnl`, or null when the subaccount has no account snapshot at the window's grain.
   */
  volume: BigNumber | null;
  /**
   * Owner wallet's Nado Points tier in the latest completed weekly epoch (the tier Nado shows as
   * current), shared by every subaccount of the owner and refreshed daily. Null when the owner
   * has no points record for that epoch.
   */
  pointsTier: NuanzePointsTier | null;
  /**
   * Trading-style label of the subaccount, from how long it held its perpetual positions over the
   * last 90 days. Not scoped to the requested timeframe. Null when no label applies: fewer than 5
   * counted positions, or no close in the last 30 days and no open position. Recomputed about
   * every six hours.
   */
  tradingStyle: NuanzeTradingStyle | null;
}

/**
 * Close-event trade extreme from `GET /subaccounts/{subaccountHex}`.
 */
export interface NuanzeSubaccountCloseTrade {
  /** Fill ID of the closing fill. */
  tradeId: number;
  /** Perp product ID. */
  productId: number;
  /** Asset ticker, e.g. `ETH`. */
  ticker: string;
  /** Close-event realized PnL of the fill. */
  realizedPnl: BigNumber;
  /** When the fill matched, as a UTC ISO 8601 string. */
  matchedAt: string;
}

/**
 * Position-based long/short bias from `GET /subaccounts/{subaccountHex}`.
 */
export interface NuanzeSubaccountLongShortBias {
  /** Share of qualifying current perp notional held long, 0-100. Null when flat. */
  longPct: BigNumber | null;
  /** Share of qualifying current perp notional held short, 0-100. Null when flat. */
  shortPct: BigNumber | null;
  /** Qualifying current long notional in USD. */
  longNotional: BigNumber;
  /** Qualifying current short notional in USD. */
  shortNotional: BigNumber;
}

/**
 * Most-traded perp market from `GET /subaccounts/{subaccountHex}`.
 */
export interface NuanzeSubaccountMostTradedMarket {
  /** Perp product ID. */
  productId: number;
  /** Asset ticker, e.g. `ETH`. */
  ticker: string;
  /** Perp fill count in the window. */
  trades: number;
  /** Windowed fill volume in USD. */
  volume: BigNumber;
}

/**
 * One hold-time bucket behind a trading-style label.
 */
export interface NuanzeTradingStyleHoldTimeBucket {
  /** Inclusive lower bound of the hold time, in seconds. */
  minSeconds: number;
  /** Exclusive upper bound of the hold time, in seconds. Null for the last, open-ended bucket. */
  maxSeconds: number | null;
  /** Counted positions whose hold time falls in the bucket. */
  positions: number;
}

/**
 * The counts behind a subaccount's {@link NuanzeTradingStyle} label, from
 * `GET /subaccounts/{subaccountHex}`.
 */
export interface NuanzeTradingStyleBreakdown {
  /** Length in days of the window the closed positions are counted over. */
  windowDays: number;
  /**
   * Positions closed in the window plus the open positions that count. The base of every style's
   * share, and the sum of `holdTimeBuckets[].positions`.
   */
  positionsCounted: number;
  /**
   * Counted positions by hold time, shortest bucket first. The buckets are contiguous and the last
   * one is open-ended. Their bounds are the ones the styles in {@link NuanzeTradingStyle} are
   * defined by.
   */
  holdTimeBuckets: NuanzeTradingStyleHoldTimeBucket[];
  /** End of the window the counts cover, as a UTC ISO 8601 string. Advances about every six hours. */
  asOf: string;
}

/**
 * Public subaccount row from `GET /leaderboard/subaccounts`.
 */
export interface NuanzeSubaccountLeaderboardItem {
  /**
   * Lowercase bytes32 subaccount hex (owner + name), the SDK `subaccountToHex` form.
   */
  subaccountHex: string;
  /** Canonical username, or null when the subaccount has not claimed one. */
  username: string | null;
  /** User-facing display name, or null when unavailable. */
  displayName: string | null;
  /** Avatar image URL, or null when the subaccount has no synced identity or none set. */
  avatarUrl: string | null;
  /**
   * Equity-basis account PnL for the requested timeframe, or null for an untraded subaccount
   * returned when `includeUntraded` is enabled.
   */
  pnl: BigNumber | null;
  /** Close-derived win count. */
  wins: number;
  /** Close-derived loss count. */
  losses: number;
  /** Win rate, or null when there are no closed trades. */
  winRate: BigNumber | null;
  /** Perp fill count in the window. */
  trades: number;
  /** Traded product IDs, sorted by fill count descending. */
  productIds: number[];
  /** Number of distinct traded products. Equals `productIds.length`. */
  productCount: number;
  /**
   * Rank across all subaccounts for the timeframe, independent of page filters, or null when the
   * subaccount has no PnL in the window.
   */
  globalRank: number | null;
  /**
   * Position among the subaccounts that pass the request's `includePrivate`, `includeUntraded`,
   * `includeUnclaimed`, and `tradingStyle` filters, in collection order (`1` = highest), counted
   * across cursor pages rather than within one. Set on every collection row; on a `viewer` or
   * position item it equals the enclosing `filteredRank`, so it is null when the filters exclude
   * that subaccount.
   */
  filteredRank: number | null;
  /**
   * Perp plus spot volume in the timeframe, from the same account snapshots and window bounds as
   * `pnl` (and as `windowVolume` on `GET /subaccounts/{subaccountHex}`), or null when the
   * subaccount has no account snapshot at the window's grain.
   */
  volume: BigNumber | null;
  /**
   * Owner wallet's Nado Points tier in the latest completed weekly epoch (the tier Nado shows as
   * current), shared by every subaccount of the owner and refreshed daily. Null when the owner
   * has no points record for that epoch.
   */
  pointsTier: NuanzePointsTier | null;
  /**
   * Trading-style label of the subaccount, from how long it held its perpetual positions over the
   * last 90 days. Not scoped to the requested timeframe. Null when no label applies: fewer than 5
   * counted positions, or no close in the last 30 days and no open position. Recomputed about
   * every six hours.
   */
  tradingStyle: NuanzeTradingStyle | null;
}

/**
 * Leaderboard row. PnL is equity-basis account PnL, not realized PnL.
 */
export interface NuanzeLeaderboardItem {
  /** Rank in the selected timeframe. */
  rank: number;
  /** Rank change versus the prior window, or null when unknown. */
  rankDelta: number | null;
  /** Lowercased wallet address. */
  address: string;
  /** Account PnL for the selected timeframe. */
  accountPnl: BigNumber;
  /** Rolling 24-hour account PnL, or null when uncovered. */
  pnl24h: BigNumber | null;
  /** 7-day account PnL, or null when uncovered. */
  pnl7d: BigNumber | null;
  /** 30-day account PnL, or null when uncovered. */
  pnl30d: BigNumber | null;
  /** All-time account PnL. */
  pnlAll: BigNumber;
  /** Close-derived win count. */
  wins: number;
  /** Close-derived loss count. */
  losses: number;
  /** Win rate, or null when there are no closed trades. */
  winRate: BigNumber | null;
  /** Traded product IDs, sorted by fill count descending. */
  productIds: number[];
  /** Number of distinct traded products. Equals `productIds.length`. */
  productCount: number;
}

/**
 * Prior-window percentage deltas on the platform summary.
 */
export interface NuanzePlatformDeltas {
  /** Volume change versus the prior equal window, or null when unavailable. */
  volumePct: BigNumber | null;
  /** Trade-count change versus the prior equal window, or null when unavailable. */
  tradesPct: BigNumber | null;
  /** Trader-count change versus the prior equal window, or null when unavailable. */
  tradersPct: BigNumber | null;
}

/**
 * Four-hourly sample of a wallet cohort's long percentage.
 */
export interface NuanzeCohortSeriesPoint {
  /** Sample time as a UTC ISO 8601 string. */
  timestamp: string;
  /** Wallets in the cohort at the sample. */
  walletCount: number;
  /** Share of the cohort's open perp notional held long, 0-100, or null when it was flat. */
  longPct: BigNumber | null;
}

/**
 * Wallet cohort bucketed by lifetime equity-basis account PnL summed across the wallet's
 * subaccounts. Every wallet that has traded belongs to exactly one cohort.
 */
export interface NuanzeCohort {
  /** Cohort key. */
  key: NuanzeCohortKey;
  /** Display label. */
  label: string;
  /** Inclusive lower lifetime PnL bound, or null when unbounded. */
  pnlMin: BigNumber | null;
  /** Exclusive upper lifetime PnL bound, or null when unbounded. */
  pnlMax: BigNumber | null;
  /** Wallets in the cohort. */
  walletCount: number;
  /** Sum of the members' lifetime account PnL. */
  pnl: BigNumber;
  /** Mean lifetime account PnL per wallet, or null when the cohort is empty. */
  averagePnl: BigNumber | null;
  /** Members with lifetime account PnL above zero. */
  walletsInProfit: number;
  /** Members with lifetime account PnL at or below zero. */
  walletsInLoss: number;
  /** Lifetime fill count across the members. */
  trades: number;
  /** Members' current open perp notional held long. */
  longNotional: BigNumber;
  /** Members' current open perp notional held short. */
  shortNotional: BigNumber;
  /** Share of open perp notional held long, 0-100, or null when the cohort is flat. */
  longPct: BigNumber | null;
  /** Share of open perp notional held short, 0-100, or null when the cohort is flat. */
  shortPct: BigNumber | null;
  /** Long percentage every four hours over the last 30 days, oldest first. */
  series: NuanzeCohortSeriesPoint[];
}

/**
 * Replica-backed wallet position snapshot. Not an execution-grade live feed.
 */
export interface NuanzeWalletPosition {
  /** Subaccount that owns the row. */
  subaccountName: string;
  /** Public product ID. */
  productId: number;
  /** Venue-native symbol. */
  symbol: string;
  /** Canonical ticker. */
  ticker: string;
  /** Venue the product trades on. */
  venue: NuanzeMarketVenue;
  /** Position direction. */
  side: NuanzePositionSide;
  /** Whether the row is a spot balance. */
  isSpot: boolean;
  /** Signed position size. */
  amount: BigNumber;
  /** Oracle price at snapshot time. */
  oraclePrice: BigNumber;
  /** Absolute notional. */
  notional: BigNumber;
  /** Unrealized PnL. */
  unrealizedPnl: BigNumber;
  /** When the snapshot was taken, as a UTC ISO 8601 string. */
  snapshotAt: string;
}

/**
 * Taker-side market tape row. Wallet identity is absent.
 */
export interface NuanzeMarketTrade {
  /** Match row ID. */
  id: number;
  /** Public product ID. */
  productId: number;
  /** Venue-native symbol. */
  symbol: string;
  /** Canonical ticker. */
  ticker: string;
  /** Venue the product trades on. */
  venue: NuanzeMarketVenue;
  /** Aggressor side. */
  side: NuanzeTradeSide;
  /** Fill price. */
  price: BigNumber;
  /** Fill size. */
  amount: BigNumber;
  /** Notional. */
  notional: BigNumber;
  /** Match time as a UTC ISO 8601 string. */
  matchedAt: string;
}

/**
 * Fields every open perpetual position leg carries, in the per-market list and in the global
 * ranking alike. Wallet addresses are returned.
 */
export interface NuanzePositionLeg {
  /** Lowercased owner address. */
  subaccountOwner: string;
  /** Subaccount name. */
  subaccountName: string;
  /** Claimed username, or null when the subaccount has no synced identity or none claimed. */
  username: string | null;
  /** Display name, or null when the subaccount has no synced identity or none set. */
  displayName: string | null;
  /** Avatar image URL, or null when the subaccount has no synced identity or none set. */
  avatarUrl: string | null;
  /** Venue-native symbol. */
  symbol: string;
  /** Margin mode. Isolated margin is isolated equity and is null when non-positive. */
  marginKind: NuanzeMarginKind;
  /** Position direction. */
  side: NuanzePositionSide;
  /** Signed exact base amount. Positive is long and negative is short. */
  amount: BigNumber;
  /** Absolute notional. Legs below $10 are excluded by the API. */
  notional: BigNumber;
  /** Unrealized PnL. */
  upnl: BigNumber;
  /**
   * Cross: market implied initial requirement. Isolated: isolated equity, or null when
   * non-positive or unavailable.
   */
  margin: BigNumber | null;
  /** Entry price, or null when unavailable. */
  entryPrice: BigNumber | null;
  /**
   * Effective isolated leverage computed from unrounded notional and isolated equity.
   * Null for cross positions or when isolated equity is unavailable.
   */
  leverage: BigNumber | null;
  /**
   * Nado indexer `openId` of this position (submission index of the opening transaction). Pass it
   * as `startCursor` with `limit: 1` to the indexer `getPositions` query, together with this row's
   * subaccount, product and `isolated: marginKind === 'isolated'`, then check the returned `openId`
   * equals it. It still resolves after the position has closed. Unique only within one subaccount,
   * market and margin mode. Null while Nuanze is resolving it: for about a minute after the
   * position first appears and again after each change to it (a fill, a liquidation, a
   * settlement). When null, query `getPositions` with `open: true` and no `startCursor` instead.
   * Not the `@nadohq/mobile-client` lifecycle UUID: `MobileClient` position reads such as
   * `getPositionHistory` reject it as an invalid request.
   */
  positionId: string | null;
  /** ISO time the position was opened. Null exactly when `positionId` is null. */
  openedAt: string | null;
  /**
   * Trading-style label of the leg's parent subaccount, from how long it held its perpetual
   * positions over the last 90 days. The same on every leg of one subaccount. Null when no label
   * applies: fewer than 5 counted positions, or no close in the last 30 days and no open position.
   * Recomputed about every six hours.
   */
  tradingStyle: NuanzeTradingStyle | null;
}

/**
 * Open perpetual position leg for a resolved market.
 */
export interface NuanzeMarketPosition extends NuanzePositionLeg {
  /**
   * Estimated price of this market at which the position starts being liquidated, rounded to the
   * market price tick: the price where maintenance health reaches zero with every other balance of
   * the subaccount held still. Below the current price for a long, above it for a short. For a
   * cross position the health is the whole subaccount's, from its latest indexed balances, and
   * spot-perp spread offsets are not modelled, so a hedged subaccount is liquidated later than
   * this. Null when the health cannot be computed, when it is already at or under zero, for a long
   * that survives the price reaching zero, and for a short whose estimate is ten times the oracle
   * price or more.
   */
  liquidationPrice: BigNumber | null;
  /**
   * USD amount the Nado app's Positions tab divides unrealized PnL by, never negative, so
   * `upnl / pnlBase` is the PnL fraction shown there. Cross: the entry cost before leverage,
   * `|amount * entryPrice| * (1 - longWeightInitial)`. Isolated: the net margin transferred into the
   * position. Null when that amount is zero (a leg entered at no cost), and for an isolated leg also
   * while its margin transferred has not been indexed yet.
   */
  pnlBase: BigNumber | null;
  /**
   * Lifetime-PnL cohort of the position's wallet, the same on every position of one wallet across
   * its subaccounts. Null when the wallet has no cohort yet. Recomputed about every five minutes.
   */
  cohort: NuanzeCohortKey | null;
}

/**
 * Current open perpetual position leg in the global ranking, ordered by signed unrealized PnL or
 * absolute notional. It carries no `liquidationPrice` or `cohort`: only `getMarketPositions`
 * computes those.
 */
export interface NuanzeOpenPosition extends NuanzePositionLeg {
  /** Public product ID for this row's market. */
  productId: number;
  /** Canonical market ticker. */
  ticker: string;
  /** Global open positions contain perpetuals only. */
  venue: 'perp';
  /** Source snapshot time for this position leg, as a UTC ISO 8601 string. */
  snapshotAt: string;
}

/**
 * OHLCV candle. Missing source bars are not interpolated. A current bucket has `complete=false`.
 */
export interface NuanzeCandle {
  /** Bar open time as a UTC ISO 8601 string. */
  openTime: string;
  /** Open price. */
  open: BigNumber;
  /** High price. */
  high: BigNumber;
  /** Low price. */
  low: BigNumber;
  /** Close price. */
  close: BigNumber;
  /** Traded volume. */
  volume: BigNumber;
  /** False when the bar is still accumulating. */
  complete: boolean;
}

/**
 * Wallet-owned execution row. Unlike market tape, both maker and taker fills are included.
 */
export interface NuanzeWalletTrade {
  /** Match row ID. */
  id: number;
  /** Subaccount that filled. */
  subaccountName: string;
  /** Public product ID. */
  productId: number;
  /** Venue-native symbol. */
  symbol: string;
  /** Canonical ticker. */
  ticker: string;
  /** Venue the product trades on. */
  venue: NuanzeMarketVenue;
  /** Side of this wallet's fill. */
  side: NuanzeTradeSide;
  /** Whether this wallet was the maker. */
  isMaker: boolean;
  /** Fill price. */
  price: BigNumber;
  /** Fill size. */
  amount: BigNumber;
  /** Notional. */
  notional: BigNumber;
  /** Match time as a UTC ISO 8601 string. */
  matchedAt: string;
}

/**
 * Sampled wallet series point. Synthetic points are the boundary anchor or carried-forward tip.
 */
export interface NuanzeSeriesPoint {
  /** Point time as a UTC ISO 8601 string. */
  timestamp: string;
  /** Metric value, or null when the bucket has no observation. */
  value: BigNumber | null;
  /** True when the point is a synthetic anchor or tip. */
  synthetic: boolean;
  /** True when the latest bucket is still provisional. */
  provisional: boolean;
}

/**
 * Public tags on a collateral event. No identity beyond the event's own owner.
 */
export interface NuanzeFlowTags {
  /** Whether the owner is tagged as a whale. */
  whale: boolean;
  /** Whether the owner is tagged as smart money. */
  smartMoney: boolean;
  /** Whether the owner is tagged as a fresh wallet. */
  freshWallet: boolean;
}

/**
 * Public on-chain collateral event. Product 0 and 11 may use fallback symbols.
 */
export interface NuanzeCollateralFlow {
  /** Event ID. */
  id: number;
  /** Deposit or withdrawal. */
  eventType: NuanzeFlowEventType;
  /** Public product ID. */
  productId: number;
  /** Asset symbol. */
  symbol: string;
  /** Exact asset amount. */
  assetAmount: BigNumber;
  /** Oracle price at event time, or null when unvalued. */
  oraclePrice: BigNumber | null;
  /** USD valuation, or null when unvalued. */
  usdValue: BigNumber | null;
  /** Lowercased owner address. */
  owner: string;
  /** Subaccount name. */
  subaccountName: string;
  /** Event time as a UTC ISO 8601 string. */
  timestamp: string;
  /** Public tags. */
  tags: NuanzeFlowTags;
}

/**
 * UTC-bucketed collateral flow point.
 */
export interface NuanzeCollateralFlowPoint {
  /** Bucket start as a UTC ISO 8601 string. */
  timestamp: string;
  /** Deposited USD in the bucket. */
  deposited: BigNumber;
  /** Withdrawn USD in the bucket. */
  withdrawn: BigNumber;
  /** Net USD in the bucket. */
  net: BigNumber;
  /** Cumulative net USD through this bucket. */
  cumulativeNet: BigNumber;
  /** Event count. */
  eventCount: number;
  /** Count of valued events. */
  valuedCount: number;
  /** Count of unvalued events. */
  unvaluedCount: number;
}

/**
 * Aggregate long/short totals for a positioning response. All reversible fields are null when any
 * contributing cell required by the grouping is suppressed.
 */
export interface NuanzePositioningTotals {
  /** Long position count at the owner/subaccount grain, or null if suppressed. */
  longPositions: number | null;
  /** Short position count at the owner/subaccount grain, or null if suppressed. */
  shortPositions: number | null;
  /** Distinct long owners, or null if suppressed. */
  longOwners: number | null;
  /** Distinct short owners, or null if suppressed. */
  shortOwners: number | null;
  /** Owners netted flat, or null if suppressed. */
  netFlatOwners: number | null;
  /** Long notional, or null if suppressed. */
  longNotional: BigNumber | null;
  /** Short notional, or null if suppressed. */
  shortNotional: BigNumber | null;
  /** Long share of positions, or null if suppressed. */
  longPositionPct: BigNumber | null;
  /** Short share of positions, or null if suppressed. */
  shortPositionPct: BigNumber | null;
  /** Long/short ratio, or null if suppressed. */
  longShortRatio: BigNumber | null;
}

/**
 * Shared fields of a privacy-preserving positioning cell. For a suppressed cell every reversible
 * value is null; only the label, key, suppressed flag, and threshold remain.
 */
export interface NuanzePositioningCellBase {
  /** Display label. */
  label: string;
  /** Side this cell describes, or null when the grouping is not by side. */
  side: NuanzePositionSide | null;
  /** True when complementary or cross-request suppression nulls reversible metrics. */
  suppressed: boolean;
  /** Owner-count suppression threshold. Always 20. */
  suppressionThreshold: 20;
  /** Position count, or null if suppressed. */
  positions: number | null;
  /** Distinct contributing owners, or null if suppressed. */
  owners: number | null;
  /** Cell notional, or null if suppressed. */
  notional: BigNumber | null;
  /** Average notional, or null if suppressed. */
  averageNotional: BigNumber | null;
  /** Share of the grouping, or null if suppressed. */
  percentage: BigNumber | null;
}

/**
 * Positioning cell grouped by side.
 */
export interface NuanzeSidePositioningCell extends NuanzePositioningCellBase {
  /** Side key. */
  key: NuanzePositionSide;
}

/**
 * Positioning cell grouped by wallet cohort.
 */
export interface NuanzeCohortPositioningCell extends NuanzePositioningCellBase {
  /** Cohort key. */
  key: NuanzeCohortKey;
}

/**
 * Positioning cell grouped by frozen USD notional bucket. Empty buckets are omitted rather than
 * returned with zeros.
 */
export interface NuanzeNotionalBucketPositioningCell extends NuanzePositioningCellBase {
  /** Notional-bucket key. */
  key: NuanzeNotionalBucket;
}

/**
 * Shared fields of every positioning response. Identity, entry price, PnL, margin, and leverage
 * are never returned.
 */
export interface NuanzeMarketPositioningBase extends NuanzeMarketIdentity {
  /** Effective inclusion threshold after request validation. */
  effectiveMinPositionUsd: NuanzeMinPositionUsd;
  /** Owner-count suppression threshold. Always 20. */
  suppressionThreshold: 20;
  /** Grouping totals; reversible fields are null when any required cell is suppressed. */
  totals: NuanzePositioningTotals;
  /** Newest contributing snapshot, or null when none. */
  newestSnapshotAt: string | null;
  /** Oldest contributing snapshot, or null when none. */
  oldestSnapshotAt: string | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Positioning grouped by side. Always two cells, long then short.
 */
export interface NuanzeMarketPositioningSideResponse extends NuanzeMarketPositioningBase {
  /** Grouping discriminator. */
  groupBy: 'side';
  /** Long and short cells. */
  cells: NuanzeSidePositioningCell[];
}

/**
 * Positioning grouped by wallet cohort.
 */
export interface NuanzeMarketPositioningCohortResponse extends NuanzeMarketPositioningBase {
  /** Grouping discriminator. */
  groupBy: 'cohort';
  /** Cohort cells. */
  cells: NuanzeCohortPositioningCell[];
}

/**
 * Positioning grouped by notional bucket.
 */
export interface NuanzeMarketPositioningNotionalBucketResponse extends NuanzeMarketPositioningBase {
  /** Grouping discriminator. */
  groupBy: 'notionalBucket';
  /** Notional-bucket cells. Empty buckets omitted. */
  cells: NuanzeNotionalBucketPositioningCell[];
}
