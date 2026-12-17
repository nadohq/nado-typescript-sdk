import { BigNumberish } from '@nadohq/shared';
import BigNumber from 'bignumber.js';
import {
  NuanzeCandle,
  NuanzeCandleInterval,
  NuanzeCohort,
  NuanzeCohortKey,
  NuanzeCollateralFlow,
  NuanzeCollateralFlowPoint,
  NuanzeCoverage,
  NuanzeFlowBucket,
  NuanzeFlowEventTypeFilter,
  NuanzeFlowTimeframe,
  NuanzeFollowedLeaderboardItem,
  NuanzeFundingRate,
  NuanzeLeaderboardItem,
  NuanzeLeaderboardTimeframe,
  NuanzeMarket,
  NuanzeMarketDetail,
  NuanzeMarketPosition,
  NuanzeMarketPositionPnlFilter,
  NuanzeMarketPositionSortBy,
  NuanzeMarketPositionSortDirection,
  NuanzeMarketPositioningCohortResponse,
  NuanzeMarketPositioningNotionalBucketResponse,
  NuanzeMarketPositioningSideResponse,
  NuanzeMarketSortBy,
  NuanzeMarketSortDirection,
  NuanzeMarketTrade,
  NuanzeMarketTradingStatus,
  NuanzeMarketVenue,
  NuanzeMinPositionUsd,
  NuanzeNewsEventType,
  NuanzeNewsSentiment,
  NuanzeNewsStory,
  NuanzeOpenPosition,
  NuanzeOpenPositionSortBy,
  NuanzeOpenPositionSortDirection,
  NuanzePlatformDeltas,
  NuanzePlatformWindow,
  NuanzePnlWindow,
  NuanzePositionSide,
  NuanzePositioningGroupBy,
  NuanzeSeriesMetric,
  NuanzeSeriesPoint,
  NuanzeSourceInterval,
  NuanzeSubaccountCloseTrade,
  NuanzeSubaccountLeaderboardItem,
  NuanzeSubaccountLongShortBias,
  NuanzeSubaccountMostTradedMarket,
  NuanzeTradingStyle,
  NuanzeTradingStyleBreakdown,
  NuanzeTradingStyleCounts,
  NuanzeWalletPosition,
  NuanzeWalletTrade,
} from './clientModelTypes';

/**
 * Params for `NuanzeClient.getMarkets`. All filters are optional and combine with AND.
 */
export interface GetNuanzeMarketsParams {
  /** Restrict to one venue. Omit for both. */
  venue?: NuanzeMarketVenue;
  /** Restrict to one tradability state. Omit for all states. */
  tradingStatus?: NuanzeMarketTradingStatus;
  /** Exact canonical ticker, matched case-insensitively. */
  ticker?: string;
  /**
   * Ordering key, default `productId`. `marketValue` orders by `marketValue.usd`; `volume24h`,
   * `openInterest`, and `priceChange24hPct` by the matching `latest` field. Markets whose key is
   * null (including a null `marketValue` or `latest`) always sort last, whatever the direction,
   * and ties break on `productId` ascending.
   */
  sortBy?: NuanzeMarketSortBy;
  /**
   * Direction for `sortBy`. When omitted, the server picks it per key: `asc` for `productId` and
   * `desc` for every other key. The SDK sends it only when supplied.
   */
  sortDirection?: NuanzeMarketSortDirection;
}

/**
 * Response of `NuanzeClient.getMarkets`.
 */
export interface GetNuanzeMarketsResponse {
  /**
   * Complete matching universe in the requested order (`productId` ascending by default). Never
   * truncated, so there is no cursor and `count` always equals this length.
   */
  markets: NuanzeMarket[];
  /** Number of markets returned. */
  count: number;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getNews`. All filters are optional.
 */
export interface GetNuanzeNewsParams {
  /** Page size, 1-100, default 30. */
  limit?: number;
  /**
   * Exact canonical ticker, matched case-insensitively across every product for the asset. Spot
   * and perpetual markets are not distinguished. When productId is also supplied, both must match.
   */
  ticker?: string;
  /** Exact public product ID. When ticker is also supplied, both filters must match. */
  productId?: number;
  /** Restrict to one sentiment. */
  sentiment?: NuanzeNewsSentiment;
  /** Restrict to one event type. */
  eventType?: NuanzeNewsEventType;
  /** When true, only stories that reference a currently tradable market. Default false. */
  tradableOnly?: boolean;
  /** Opaque exclusive cursor bound to the normalized filters. */
  cursor?: string;
}

/**
 * Response of `NuanzeClient.getNews`.
 */
export interface GetNuanzeNewsResponse {
  /** Published stories, newest first. */
  stories: NuanzeNewsStory[];
  /** Cursor for the next page, or null when exhausted. */
  nextCursor: string | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Selects a market for scoped GET operations under `/markets/{ticker}`. The `{ticker}` path
 * segment accepts a canonical ticker, legacy source symbol, or numeric product ID. At least one
 * of `ticker` or `productId` is required. When both are supplied, `productId` is encoded as the
 * path segment and `ticker` is ignored (neither field is sent as a query parameter).
 */
export type NuanzeMarketSelector =
  | {
      /**
       * Canonical ticker or legacy source symbol. Case-insensitive. Used as the path segment when
       * `productId` is omitted; ignored when `productId` is supplied.
       */
      ticker: string;
      /**
       * Public product ID. When supplied, used as the path segment and `ticker` is ignored.
       */
      productId?: number;
    }
  | {
      ticker?: string;
      /** Public product ID used as the path segment. */
      productId: number;
    };

/**
 * Params for `NuanzeClient.getMarketByTicker`. Requires {@link NuanzeMarketSelector}.
 */
export type GetNuanzeMarketByTickerParams = NuanzeMarketSelector & {
  /** Restrict to one venue. Omit to use the asset's primary venue. */
  venue?: NuanzeMarketVenue;
  /**
   * When true and `venue` is omitted, reject a multi-venue canonical ticker with
   * `AMBIGUOUS_MARKET`. Default false.
   */
  strictVenue?: boolean;
  /** Max published stories to include, 1-30, default 12. */
  newsLimit?: number;
};

/**
 * Response of `NuanzeClient.getMarketByTicker`.
 */
export type GetNuanzeMarketByTickerResponse = NuanzeMarketDetail;

/**
 * Params for `NuanzeClient.getFundingRates`.
 */
export interface GetNuanzeFundingRatesParams {
  /** Repeatable product ID filter with OR semantics. */
  productId?: number | number[];
  /** If supplied, only `perp` is valid. */
  venue?: 'perp';
}

/**
 * Response of `NuanzeClient.getFundingRates`.
 */
export interface GetNuanzeFundingRatesResponse {
  /** Latest observation per matching active perpetual. */
  rates: NuanzeFundingRate[];
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getLeaderboard`.
 */
export interface GetNuanzeLeaderboardParams {
  /** Ranking window, default `30d`. */
  timeframe?: NuanzeLeaderboardTimeframe;
  /** Page size, 1-200, default 100. */
  limit?: number;
  /** Offset, 0-10000, default 0. */
  offset?: number;
  /**
   * Optional EVM wallet address (`0x` plus 40 hex characters) selecting the viewer
   * perspective. It is an unauthenticated explicit-identifier claim: it selects whose
   * row is returned in `viewer` and proves nothing about who is asking. The viewer
   * lookup is independent of `limit` and `offset` and never alters pagination.
   */
  viewAs?: string;
}

/**
 * Response of `NuanzeClient.getLeaderboard`.
 */
export interface GetNuanzeLeaderboardResponse {
  /** Echoed timeframe. */
  timeframe: NuanzeLeaderboardTimeframe;
  /** Ranked rows for this page. */
  items: NuanzeLeaderboardItem[];
  /** Requested page size. */
  limit: number;
  /** Requested offset. */
  offset: number;
  /** Total ranked rows. */
  total: number;
  /**
   * Full leaderboard row for the `viewAs` address, or null when `viewAs` was omitted
   * or no source row exists for the address.
   */
  viewer: NuanzeLeaderboardItem | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getWalletLeaderboardPosition`.
 */
export interface GetNuanzeWalletLeaderboardPositionParams {
  /** Explicit public EVM wallet address (`0x` plus 40 hex characters) to look up. */
  address: string;
  /** Ranking window, default `30d`. */
  timeframe?: NuanzeLeaderboardTimeframe;
}

/**
 * Response of `NuanzeClient.getWalletLeaderboardPosition`.
 */
export interface GetNuanzeWalletLeaderboardPositionResponse {
  /** Echoed timeframe. */
  timeframe: NuanzeLeaderboardTimeframe;
  /**
   * Global leaderboard row for the address, independent of collection pagination. Null only
   * when the wallet leaderboard source row is absent.
   */
  item: NuanzeLeaderboardItem | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getSubaccountLeaderboard`.
 */
export interface GetNuanzeSubaccountLeaderboardParams {
  /** Ranking window, default `30d`. */
  timeframe?: NuanzeLeaderboardTimeframe;
  /** Page size, 1-200, default 100. */
  limit?: number;
  /**
   * Opaque cursor from the previous page. It is bound to the normalized filters and must be
   * returned unchanged.
   */
  cursor?: string;
  /** Include subaccounts with Private Mode enabled, default false. */
  includePrivate?: boolean;
  /** Include subaccounts with no PnL in the requested window, default false. */
  includeUntraded?: boolean;
  /** Include subaccounts without a claimed username, default true. */
  includeUnclaimed?: boolean;
  /**
   * Keep only subaccounts carrying this trading-style label. A subaccount with no label never
   * matches. It counts as one of the active filters, so `totalCount` and every `filteredRank`
   * then count within the label, and cursors are bound to it. Omit it to apply no trading-style
   * filter.
   */
  tradingStyle?: NuanzeTradingStyle;
  /**
   * Optional bytes32 subaccount hex (`0x` plus 64 hex characters, the SDK
   * `subaccountToHex` form) selecting the viewer perspective. It is an unauthenticated
   * explicit-identifier claim: it selects whose row is returned in `viewer` and proves
   * nothing about who is asking. The viewer lookup uses the same timeframe and active
   * filters as the page but is independent of `limit` and `cursor` and never alters
   * pagination.
   */
  viewAs?: string;
}

/**
 * Response of `NuanzeClient.getSubaccountLeaderboard`.
 */
export interface GetNuanzeSubaccountLeaderboardResponse {
  /** Echoed timeframe. */
  timeframe: NuanzeLeaderboardTimeframe;
  /** Total subaccounts matching the active filters. */
  totalCount: number;
  /**
   * Subaccounts per trading-style label. Each count is the `totalCount` the same request reports
   * with `tradingStyle` set to that label: it follows `timeframe`, `includePrivate`,
   * `includeUntraded`, and `includeUnclaimed` and ignores the request's own `tradingStyle`, so
   * the counts stay the same whichever label is selected. Subaccounts with no label are in none
   * of them, so they can sum to less than the `totalCount` of the request without
   * `tradingStyle`.
   */
  tradingStyleCounts: NuanzeTradingStyleCounts;
  /** Ranked rows for this page. */
  items: NuanzeSubaccountLeaderboardItem[];
  /** Opaque cursor for the next page, or null when this is the final page. */
  nextCursor: string | null;
  /**
   * Viewer for the `viewAs` subaccount, or null when `viewAs` was omitted or no source
   * row exists for the subaccount. An existing but filter-excluded row keeps its full
   * `item` (including `globalRank`, which is filter-independent) with `filteredRank`
   * null; an included row carries both ranks.
   */
  viewer: {
    /** Rank within the filter-defined population, or null when excluded. */
    filteredRank: number | null;
    /** Full subaccount leaderboard source row. */
    item: NuanzeSubaccountLeaderboardItem | null;
  } | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getSubaccountLeaderboardPosition`.
 */
export interface GetNuanzeSubaccountLeaderboardPositionParams {
  /**
   * Explicit public bytes32 subaccount hex (`0x` plus 64 hex characters, the SDK
   * `subaccountToHex` form) to look up.
   */
  subaccountHex: string;
  /** Ranking window, default `30d`. */
  timeframe?: NuanzeLeaderboardTimeframe;
  /** Include subaccounts with Private Mode enabled in the filtered-rank population, default false. */
  includePrivate?: boolean;
  /** Include subaccounts with no PnL in the requested window in the filtered-rank population, default false. */
  includeUntraded?: boolean;
  /** Include subaccounts without a claimed username in the filtered-rank population, default true. */
  includeUnclaimed?: boolean;
  /**
   * Keep only subaccounts carrying this trading-style label in the filtered-rank population. A
   * subaccount with no label never matches, so `filteredRank` is then its rank within the label,
   * or null when it carries another label or none. Omit it to apply no trading-style filter.
   */
  tradingStyle?: NuanzeTradingStyle;
}

/**
 * Response of `NuanzeClient.getSubaccountLeaderboardPosition`.
 */
export interface GetNuanzeSubaccountLeaderboardPositionResponse {
  /** Echoed timeframe. */
  timeframe: NuanzeLeaderboardTimeframe;
  /**
   * Rank within the filter-defined population. Null when the source row is absent or when the
   * existing row is excluded by the active privacy, trading, username-claim, or trading-style
   * filters.
   */
  filteredRank: number | null;
  /**
   * Full subaccount leaderboard source row, including the filter-independent `globalRank`. Null
   * only when no source row exists for the subaccount; an existing but filter-excluded row
   * keeps its full item with `filteredRank` null.
   */
  item: NuanzeSubaccountLeaderboardItem | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getSubaccountStats`.
 */
export interface GetNuanzeSubaccountStatsParams {
  /**
   * Explicit public bytes32 subaccount hex (`0x` plus 64 hex characters, the SDK
   * `subaccountToHex` form) to look up.
   */
  subaccountHex: string;
  /** Stat window, default `30d`. */
  timeframe?: NuanzeLeaderboardTimeframe;
}

/**
 * Response of `NuanzeClient.getSubaccountStats`.
 */
export interface GetNuanzeSubaccountStatsResponse {
  /** Lowercase bytes32 subaccount hex (owner + name). */
  subaccountHex: string;
  /** Echoed stat window. */
  timeframe: NuanzeLeaderboardTimeframe;
  /** Lowercase subaccount owner address. */
  owner: string;
  /** Subaccount name. */
  subaccountName: string;
  /** Canonical username, or null when the subaccount has not claimed one. */
  username: string | null;
  /** User-facing display name, or null when unavailable. */
  displayName: string | null;
  /** Equity-basis account PnL for the window, or null for an untraded window. */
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
  /** Rank across all subaccounts for the window. Null when the subaccount has no PnL. */
  globalRank: number | null;
  /** Rank with private, untraded, and unclaimed subaccounts included. */
  filteredRank: number | null;
  /** Lifetime fill volume in USD. */
  cumulativeVolume: BigNumber;
  /** Window fill volume in USD. */
  windowVolume: BigNumber;
  /** Window PnL delta in USD. */
  windowPnl: BigNumber;
  /** Notional-weighted effective leverage over current isolated perp legs. Null when none. */
  averageLeverage: BigNumber | null;
  /** Fill with the largest close-event realized PnL in the window. Null when no closes. */
  bestTrade: NuanzeSubaccountCloseTrade | null;
  /** Fill with the smallest close-event realized PnL in the window. Null when no closes. */
  worstTrade: NuanzeSubaccountCloseTrade | null;
  /** Point-in-time bias from current open perp legs. */
  longShortBias: NuanzeSubaccountLongShortBias;
  /** Top perp market by fill count in the window. Null when no activity row. */
  mostTradedMarket: NuanzeSubaccountMostTradedMarket | null;
  /**
   * Trading-style label of the subaccount, from how long it held its perpetual positions over the
   * last 90 days. Not scoped to `timeframe`. Null when no label applies: fewer than 5 counted
   * positions, or no close in the last 30 days and no open position. Recomputed about every six
   * hours.
   */
  tradingStyle: NuanzeTradingStyle | null;
  /**
   * The counts behind `tradingStyle`, not scoped to `timeframe`. Null when the subaccount held no
   * perpetual position in the label's window, and `tradingStyle` is then null too. Present with a
   * null `tradingStyle` when the subaccount has positions but no label applies.
   */
  tradingStyleBreakdown: NuanzeTradingStyleBreakdown | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getFollowedLeaderboard`. `timeframe` is required and applies to
 * every per-subaccount figure.
 */
export interface GetNuanzeFollowedLeaderboardParams {
  /** Lowercase or mixed-case bytes32 hex of the follower subaccount whose active graph is ranked. */
  subaccountHex: string;
  /** Ranking window for every per-subaccount figure. */
  timeframe: NuanzeLeaderboardTimeframe;
  /** Include followed subaccounts with no PnL in the requested window, default true. */
  includeUntraded?: boolean;
  /** Include followed subaccounts with Private Mode enabled, default false. */
  includePrivate?: boolean;
  /** Include followed subaccounts without a claimed username, default true. */
  includeUnclaimed?: boolean;
  /**
   * Keep only followed subaccounts carrying this trading-style label. A subaccount with no label
   * never matches. It counts as one of the active filters, so every `filteredRank` then counts
   * within the label, and cursors are bound to it. Omit it to apply no trading-style filter.
   */
  tradingStyle?: NuanzeTradingStyle;
  /** Page size, 1-200, default 100. */
  limit?: number;
  /**
   * Opaque cursor from the previous page. It is bound to the follower subaccount and normalized
   * filters and must be returned unchanged.
   */
  cursor?: string;
  /**
   * Optional bytes32 subaccount hex (`0x` plus 64 hex characters, the SDK `subaccountToHex`
   * form) selecting the viewer perspective within the follower's graph. It is an
   * unauthenticated explicit-identifier claim: it selects whose row is returned in `viewer`
   * and proves nothing about who is asking. The viewer lookup uses the same timeframe and
   * active filters as the page but is independent of `limit` and `cursor` and never alters
   * pagination.
   */
  viewAs?: string;
}

/**
 * Response of `NuanzeClient.getFollowedLeaderboard`.
 */
export interface GetNuanzeFollowedLeaderboardResponse {
  /** Echoed timeframe. */
  timeframe: NuanzeLeaderboardTimeframe;
  /**
   * Followed subaccounts per trading-style label. Each count is the number of followed
   * subaccounts the same request lists, across all pages, with `tradingStyle` set to that label:
   * it follows `timeframe`, `includeUntraded`, `includePrivate`, and `includeUnclaimed` and
   * ignores the request's own `tradingStyle`, so the counts stay the same whichever label is
   * selected. Followed subaccounts with no label are in none of them.
   */
  tradingStyleCounts: NuanzeTradingStyleCounts;
  /** Actively followed subaccounts, sorted by PnL descending with nulls last. */
  items: NuanzeFollowedLeaderboardItem[];
  /** Opaque cursor for the next page, or null when this is the final page. */
  nextCursor: string | null;
  /**
   * Viewer for the `viewAs` subaccount, or null when `viewAs` was omitted or the follower has
   * no active follow edge to that subaccount. An existing but filter-excluded followed row
   * keeps its full `item` (including `globalRank`, which is filter-independent) with
   * `filteredRank` null; an included row carries both ranks, with `filteredRank` counted among
   * the follower's filter-passing followed subaccounts only.
   */
  viewer: {
    /** Rank among the follower's filter-passing followed subaccounts, or null when excluded. */
    filteredRank: number | null;
    /** Full followed leaderboard row. */
    item: NuanzeFollowedLeaderboardItem | null;
  } | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getFollowedLeaderboardPosition`. `timeframe` is required, as on the
 * followed collection.
 */
export interface GetNuanzeFollowedLeaderboardPositionParams {
  /** Lowercase or mixed-case bytes32 hex of the follower subaccount whose active graph is ranked. */
  subaccountHex: string;
  /**
   * Bytes32 subaccount hex (`0x` plus 64 hex characters, the SDK `subaccountToHex` form) of the
   * followed subaccount to position within the follower's leaderboard. Both identifiers are
   * unauthenticated explicit-identifier claims and prove nothing about who is asking.
   */
  viewAs: string;
  /** Ranking window for every per-subaccount figure. */
  timeframe: NuanzeLeaderboardTimeframe;
  /** Include followed subaccounts with no PnL in the requested window in the filtered-rank population, default true. */
  includeUntraded?: boolean;
  /** Include followed subaccounts with Private Mode enabled in the filtered-rank population, default false. */
  includePrivate?: boolean;
  /** Include followed subaccounts without a claimed username in the filtered-rank population, default true. */
  includeUnclaimed?: boolean;
  /**
   * Keep only followed subaccounts carrying this trading-style label in the filtered-rank
   * population. A subaccount with no label never matches, so `filteredRank` is then its rank
   * within the label, or null when it carries another label or none. Omit it to apply no
   * trading-style filter.
   */
  tradingStyle?: NuanzeTradingStyle;
}

/**
 * Response of `NuanzeClient.getFollowedLeaderboardPosition`.
 */
export interface GetNuanzeFollowedLeaderboardPositionResponse {
  /** Echoed timeframe. */
  timeframe: NuanzeLeaderboardTimeframe;
  /**
   * Rank among the follower's filter-passing followed subaccounts. Null when the follower does
   * not actively follow the subaccount or when the followed row is excluded by the active
   * trading, privacy, username-claim, or trading-style filters.
   */
  filteredRank: number | null;
  /**
   * Full followed leaderboard row, including the filter-independent global `globalRank`. Null
   * only when the follower has no active follow edge to the subaccount; a filter-excluded
   * followed row keeps its full item with `filteredRank` null.
   */
  item: NuanzeFollowedLeaderboardItem | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getPlatformSummary`.
 */
export interface GetNuanzePlatformSummaryParams {
  /** Comparison window, default `30d`. */
  window?: NuanzePlatformWindow;
}

/**
 * Response of `NuanzeClient.getPlatformSummary`.
 */
export interface GetNuanzePlatformSummaryResponse {
  /** Echoed window. */
  window: NuanzePlatformWindow;
  /** Rolling 24-hour volume. */
  volume24h: BigNumber;
  /** Rolling 24-hour trade count. */
  trades24h: number;
  /** Rolling 24-hour trader count. */
  traders24h: number;
  /** Volume over the selected window. */
  windowVolume: BigNumber;
  /** Trade count over the selected window. */
  windowTrades: number;
  /** Trader count over the selected window. */
  windowTraders: number;
  /** Prior-window percentage deltas. */
  deltas: NuanzePlatformDeltas;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Response of `NuanzeClient.getCohorts`.
 */
export interface GetNuanzeCohortsResponse {
  /** All six cohorts, always in `NUANZE_COHORT_KEYS` order (most to least profitable). */
  items: NuanzeCohort[];
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getWalletSummary`.
 */
export interface GetNuanzeWalletSummaryParams {
  /** EVM address; mixed case is accepted and normalized to lowercase. */
  address: string;
  /** Exact subaccount. Omit to sum latest cumulative values across known subaccounts. */
  subaccountName?: string;
  /** PnL lookback, default `30d`. */
  pnlWindow?: NuanzePnlWindow;
}

/**
 * Response of `NuanzeClient.getWalletSummary`.
 */
export interface GetNuanzeWalletSummaryResponse {
  /** Lowercased address. */
  address: string;
  /** Selected subaccount, or null when aggregated. */
  subaccountName: string | null;
  /** Number of known subaccounts contributing to the snapshot. */
  subaccountCount: number;
  /** Echoed PnL window. */
  pnlWindow: NuanzePnlWindow;
  /** Latest cumulative account PnL. */
  accountPnl: BigNumber;
  /** Account PnL over the selected window. */
  windowPnl: BigNumber;
  /** Equity when available. */
  equity: BigNumber | null;
  /** Cumulative traded volume. */
  cumulativeVolume: BigNumber;
  /** Volume over the selected window. */
  windowVolume: BigNumber;
  /** Lifetime trade count. */
  totalTrades: number;
  /** Lifetime close-derived win count. */
  wins: number;
  /** Lifetime close-derived loss count. */
  losses: number;
  /** Lifetime win rate, or null when there are no closed trades. */
  winRate: BigNumber | null;
  /**
   * Close-derived win count over `pnlWindow`, counted over whole calendar days with the bound the
   * leaderboards use (`24h` is today plus yesterday, `7d` today plus the seven days before it), so
   * it agrees with the leaderboard row for the same timeframe.
   */
  windowWins: number;
  /** Close-derived loss count over `pnlWindow`, with the same day bounds as `windowWins`. */
  windowLosses: number;
  /** Win rate over `pnlWindow`, or null when the window holds no decided close. */
  windowWinRate: BigNumber | null;
  /** Latest snapshot time as a UTC ISO 8601 string. */
  snapshotAt: string;
  /** Whether the window has full historical coverage. */
  coverage: NuanzeCoverage;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getWalletPositions`.
 */
export interface GetNuanzeWalletPositionsParams {
  /** EVM address; mixed case is accepted and normalized to lowercase. */
  address: string;
  /** Exact subaccount. Omit to list all known subaccounts. */
  subaccountName?: string;
  /** Repeatable product ID filter with OR semantics. */
  productId?: number | number[];
  /** Include spot rows. Default false. */
  includeSpot?: boolean;
}

/**
 * Response of `NuanzeClient.getWalletPositions`.
 */
export interface GetNuanzeWalletPositionsResponse {
  /** Lowercased address. */
  address: string;
  /** Snapshot rows, at most 500. */
  positions: NuanzeWalletPosition[];
  /** Number of rows returned. */
  count: number;
  /** Newest row snapshot time, or null when empty. */
  newestSnapshotAt: string | null;
  /** Oldest row snapshot time, or null when empty. */
  oldestSnapshotAt: string | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getMarketTrades`. Requires {@link NuanzeMarketSelector}.
 */
export type GetNuanzeMarketTradesParams = NuanzeMarketSelector & {
  /** Restrict to one venue. Omit to use the asset's primary venue. */
  venue?: NuanzeMarketVenue;
  /**
   * When true and `venue` is omitted, reject a multi-venue canonical ticker with
   * `AMBIGUOUS_MARKET`. Default false.
   */
  strictVenue?: boolean;
  /** Page size, 1-200, default 50. */
  limit?: number;
  /** Inclusive start as a UTC ISO 8601 string. */
  from?: string;
  /** Exclusive end as a UTC ISO 8601 string. */
  to?: string;
  /** Opaque exclusive cursor bound to the normalized filters. */
  cursor?: string;
};

/**
 * Response of `NuanzeClient.getMarketTrades`.
 */
export interface GetNuanzeMarketTradesResponse {
  /** Public product ID. */
  productId: number;
  /** Venue-native symbol. */
  symbol: string;
  /** Canonical ticker. */
  ticker: string;
  /** Venue the product trades on. */
  venue: NuanzeMarketVenue;
  /** Taker-side rows, newest first. */
  trades: NuanzeMarketTrade[];
  /** Cursor for the next page, or null when exhausted. */
  nextCursor: string | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getMarketCandles`. Requires {@link NuanzeMarketSelector}.
 */
export type GetNuanzeMarketCandlesParams = NuanzeMarketSelector & {
  /** Restrict to one venue. Omit to use the asset's primary venue. */
  venue?: NuanzeMarketVenue;
  /**
   * When true and `venue` is omitted, reject a multi-venue canonical ticker with
   * `AMBIGUOUS_MARKET`. Default false.
   */
  strictVenue?: boolean;
  /** Bar interval, default `1h`. */
  interval?: NuanzeCandleInterval;
  /** Inclusive start as a UTC ISO 8601 string. */
  from?: string;
  /** Exclusive end as a UTC ISO 8601 string. */
  to?: string;
  /** Newest matching bars to return, 1-750, default 200. Returned oldest-to-newest. */
  limit?: number;
};

/**
 * Response of `NuanzeClient.getMarketCandles`.
 */
export interface GetNuanzeMarketCandlesResponse {
  /** Public product ID. */
  productId: number;
  /** Venue-native symbol. */
  symbol: string;
  /** Canonical ticker. */
  ticker: string;
  /** Venue the product trades on. */
  venue: NuanzeMarketVenue;
  /** Echoed interval. */
  interval: NuanzeCandleInterval;
  /** Bars oldest-to-newest, at most 750. */
  candles: NuanzeCandle[];
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getWalletTrades`.
 */
export interface GetNuanzeWalletTradesParams {
  /** EVM address; mixed case is accepted and normalized to lowercase. */
  address: string;
  /** Exact subaccount. Omit to include all known subaccounts. */
  subaccountName?: string;
  /** Repeatable product ID filter with OR semantics. */
  productId?: number | number[];
  /** Inclusive start as a UTC ISO 8601 string. */
  from?: string;
  /** Exclusive end as a UTC ISO 8601 string. */
  to?: string;
  /** Page size, 1-200, default 50. */
  limit?: number;
  /** Opaque exclusive cursor bound to the normalized filters. */
  cursor?: string;
}

/**
 * Response of `NuanzeClient.getWalletTrades`.
 */
export interface GetNuanzeWalletTradesResponse {
  /** Lowercased address. */
  address: string;
  /** Maker and taker fills, newest first. */
  trades: NuanzeWalletTrade[];
  /** Cursor for the next page, or null when exhausted. */
  nextCursor: string | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getWalletPnl`.
 */
export interface GetNuanzeWalletPnlParams {
  /** EVM address; mixed case is accepted and normalized to lowercase. */
  address: string;
  /** Exact subaccount. Omit to sum latest cumulative values across known subaccounts. */
  subaccountName?: string;
  /** Lookback window, default `30d`. */
  window?: NuanzePnlWindow;
}

/**
 * Response of `NuanzeClient.getWalletPnl`.
 */
export interface GetNuanzeWalletPnlResponse {
  /** Lowercased address. */
  address: string;
  /** Selected subaccount, or null when aggregated. */
  subaccountName: string | null;
  /** Echoed window. */
  window: NuanzePnlWindow;
  /** Inclusive window start as a UTC ISO 8601 string. */
  windowStart: string;
  /** Exclusive window end as a UTC ISO 8601 string. */
  windowEnd: string;
  /** Cumulative account PnL at window start. */
  openingAccountPnl: BigNumber;
  /** Latest cumulative account PnL. */
  latestAccountPnl: BigNumber;
  /** Window delta. */
  windowPnl: BigNumber;
  /** Equity at window start, or null when unavailable. */
  openingEquity: BigNumber | null;
  /** Latest equity, or null when unavailable. */
  latestEquity: BigNumber | null;
  /** Volume over the window. */
  volumeDelta: BigNumber;
  /** Snapshot grain used for the window. */
  sourceInterval: NuanzeSourceInterval;
  /** Latest snapshot time as a UTC ISO 8601 string. */
  latestSnapshotAt: string;
  /** Whether the window has full historical coverage. */
  coverage: NuanzeCoverage;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getWalletPnlSeries`.
 */
export interface GetNuanzeWalletPnlSeriesParams {
  /** EVM address; mixed case is accepted and normalized to lowercase. */
  address: string;
  /** Exact subaccount. Omit to sum latest cumulative values across known subaccounts. */
  subaccountName?: string;
  /** Series metric, default `pnl`. */
  metric?: NuanzeSeriesMetric;
  /** Lookback window, default `30d`. */
  window?: NuanzePnlWindow;
}

/**
 * Response of `NuanzeClient.getWalletPnlSeries`.
 */
export interface GetNuanzeWalletPnlSeriesResponse {
  /** Lowercased address. */
  address: string;
  /** Selected subaccount, or null when aggregated. */
  subaccountName: string | null;
  /** Echoed metric. */
  metric: NuanzeSeriesMetric;
  /** Echoed window. */
  window: NuanzePnlWindow;
  /** At most 1,000 deterministically sampled points, oldest to newest. */
  points: NuanzeSeriesPoint[];
  /** Snapshot grain used for the series. */
  sourceInterval: NuanzeSourceInterval;
  /** Whether the window has full historical coverage. */
  coverage: NuanzeCoverage;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getCollateralFlows`.
 */
export interface GetNuanzeCollateralFlowsParams {
  /** Event type filter, default `all`. */
  eventType?: NuanzeFlowEventTypeFilter;
  /** Exclude events with USD valuation below this decimal string. Unvalued events remain without it. */
  minUsd?: string;
  /** Repeatable product ID filter with OR semantics. */
  productId?: number | number[];
  /** Lookback window, default `24h`. */
  timeframe?: NuanzeFlowTimeframe;
  /** Page size, 1-200, default 50. */
  limit?: number;
  /** Opaque exclusive cursor bound to the normalized filters. */
  cursor?: string;
}

/**
 * Response of `NuanzeClient.getCollateralFlows`.
 */
export interface GetNuanzeCollateralFlowsResponse {
  /** Events, newest first. */
  events: NuanzeCollateralFlow[];
  /** Cursor for the next page, or null when exhausted. */
  nextCursor: string | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getCollateralFlowSummary`.
 */
export interface GetNuanzeCollateralFlowSummaryParams {
  /** Lookback window, default `24h`. */
  timeframe?: NuanzeFlowTimeframe;
  /** Repeatable product ID filter with OR semantics. */
  productId?: number | number[];
  /** Exclude events with USD valuation below this decimal string. */
  minUsd?: string;
}

/**
 * Response of `NuanzeClient.getCollateralFlowSummary`.
 */
export interface GetNuanzeCollateralFlowSummaryResponse {
  /** Echoed timeframe. */
  timeframe: NuanzeFlowTimeframe;
  /** Deposited USD. */
  deposited: BigNumber;
  /** Withdrawn USD. */
  withdrawn: BigNumber;
  /** Net USD. */
  net: BigNumber;
  /** Gross USD. */
  gross: BigNumber;
  /** Deposit event count. */
  depositCount: number;
  /** Withdrawal event count. */
  withdrawalCount: number;
  /** Count of valued events. */
  valuedCount: number;
  /** Count of unvalued events. */
  unvaluedCount: number;
  /** Prior equal-window net, or null for `all`. */
  priorNet: BigNumber | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getCollateralFlowSeries`.
 */
export interface GetNuanzeCollateralFlowSeriesParams {
  /** Lookback window, default `24h`. */
  timeframe?: NuanzeFlowTimeframe;
  /** Repeatable product ID filter with OR semantics. */
  productId?: number | number[];
  /** Exclude events with USD valuation below this decimal string. */
  minUsd?: string;
  /** UTC bucket. Defaults are hour for 24h/7d and day for 30d/all. */
  bucket?: NuanzeFlowBucket;
}

/**
 * Response of `NuanzeClient.getCollateralFlowSeries`.
 */
export interface GetNuanzeCollateralFlowSeriesResponse {
  /** Echoed timeframe. */
  timeframe: NuanzeFlowTimeframe;
  /** Echoed bucket. */
  bucket: NuanzeFlowBucket;
  /** UTC buckets, at most 1,000. */
  points: NuanzeCollateralFlowPoint[];
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getMarketPositioning`. Requires {@link NuanzeMarketSelector}. Resolves
 * only an active perpetual.
 */
export type GetNuanzeMarketPositioningParams = NuanzeMarketSelector & {
  /** If supplied, only `perp` is valid. */
  venue?: 'perp';
  /**
   * When true and `venue` is omitted, reject a multi-venue canonical ticker with
   * `AMBIGUOUS_MARKET`. Default false.
   */
  strictVenue?: boolean;
  /** Cell grouping, default `side`. */
  groupBy?: NuanzePositioningGroupBy;
  /** Inclusion threshold as a USD string, default `'10'`. */
  minPositionUsd?: NuanzeMinPositionUsd;
};

/**
 * Response of `NuanzeClient.getMarketPositioning`. Discriminated by `groupBy`.
 */
export type GetNuanzeMarketPositioningResponse =
  | NuanzeMarketPositioningSideResponse
  | NuanzeMarketPositioningCohortResponse
  | NuanzeMarketPositioningNotionalBucketResponse;

/**
 * Params for `NuanzeClient.getMarketPositions`. Requires {@link NuanzeMarketSelector}. Resolves
 * only an active perpetual. Every filter is optional, and the ones supplied combine with AND.
 */
export type GetNuanzeMarketPositionsParams = NuanzeMarketSelector & {
  /** If supplied, only `perp` is valid. */
  venue?: 'perp';
  /** Page size, 1-200, default 50. */
  limit?: number;
  /**
   * Primary ordering field, default `notional`. Notional and amount use absolute values; PnL remains
   * signed. Legs with no value for the field (`margin` or `liquidationPrice` of null) come last in
   * both directions.
   */
  sortBy?: NuanzeMarketPositionSortBy;
  /** Primary ordering direction, default `desc`. */
  sortDirection?: NuanzeMarketPositionSortDirection;
  /**
   * Include legs owned by subaccounts with Private Mode enabled, default false. Applies to
   * `positions`, `totalCount` and `dataUpdatedAt`. A leg whose subaccount never synced identity is
   * treated as public.
   */
  includePrivate?: boolean;
  /** Keep only long or only short legs. */
  side?: NuanzePositionSide;
  /**
   * Keep only legs in unrealized profit or only legs in unrealized loss. Compared against the
   * unrounded `upnl`.
   */
  pnl?: NuanzeMarketPositionPnlFilter;
  /**
   * Keep legs whose entry price is at least this. Compared against the unrounded entry price. Must
   * not exceed `maxEntryPrice`, be negative, or carry more than 18 fractional digits.
   */
  minEntryPrice?: BigNumberish;
  /** Keep legs whose entry price is at most this. Same rules as `minEntryPrice`. */
  maxEntryPrice?: BigNumberish;
  /**
   * Keep legs whose absolute USD notional is at least this. `100000` selects the legs
   * `getMarketPositioning` groups as the `whale` notional bucket.
   */
  minNotional?: BigNumberish;
  /**
   * Keep legs whose wallet address, username or display name contains this text, ignoring case. At
   * most 64 characters; a blank value is no filter.
   */
  search?: string;
  /**
   * Keep legs of the subaccounts this bytes32 subaccount hex actively follows. An explicit
   * identifier, not proof of who is asking. A subaccount that follows no one yields an empty list.
   */
  followedBy?: string;
  /** Keep legs of wallets in this lifetime-PnL cohort. */
  cohort?: NuanzeCohortKey;
  /**
   * Keep legs of the subaccounts ranked at or above this place (1-1000) on the subaccount
   * leaderboard, by the `globalRank` `getSubaccountLeaderboard` reports for `leaderboardTimeframe`.
   * `100` selects the top 100 traders.
   */
  leaderboardMaxRank?: number;
  /**
   * Timeframe of the ranking `leaderboardMaxRank` reads, `30d` when omitted. Only valid together
   * with `leaderboardMaxRank`.
   */
  leaderboardTimeframe?: NuanzeLeaderboardTimeframe;
  /**
   * Opaque exclusive cursor bound to the resolved product, a non-default `sortBy` or
   * `sortDirection`, `includePrivate` and every filter supplied. Keep all of them unchanged while
   * paginating; the server rejects a cursor reused with different values with
   * `CURSOR_FILTER_MISMATCH`.
   */
  cursor?: string;
};

/**
 * Response of `NuanzeClient.getMarketPositions`.
 */
export interface GetNuanzeMarketPositionsResponse {
  /** Public product ID. */
  productId: number;
  /** Venue-native symbol. */
  symbol: string;
  /** Canonical ticker. */
  ticker: string;
  /** Venue the product trades on. */
  venue: NuanzeMarketVenue;
  /** Open legs in the requested order. */
  positions: NuanzeMarketPosition[];
  /**
   * Number of open legs that pass the supplied filters, `includePrivate` and the $10 notional cut.
   * The size of the whole filtered list, the same on every page.
   */
  totalCount: number;
  /** Cursor for the next page, or null when exhausted. */
  nextCursor: string | null;
  /**
   * When the position snapshots visible under `includePrivate` were last updated, or null when
   * unknown. Not narrowed by the filters.
   */
  dataUpdatedAt: string | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}

/**
 * Params for `NuanzeClient.getOpenPositions`. This is a current global snapshot and has no
 * timeframe parameter.
 */
export interface GetNuanzeOpenPositionsParams {
  /** Page size, 1-200, default 50. */
  limit?: number;
  /**
   * Ordering key, default `pnl` (signed unrealized PnL). `notional` orders by absolute USD
   * notional. Cursors are bound to a non-default `sortBy`, so keep the same `sortBy` on every
   * page when paginating with `cursor`.
   */
  sortBy?: NuanzeOpenPositionSortBy;
  /**
   * Direction applied to `sortBy`, default `desc`: largest gainers or largest absolute notional
   * first. With `sortBy: 'pnl'`, `asc` lists the largest losers.
   */
  sortDirection?: NuanzeOpenPositionSortDirection;
  /**
   * Include legs owned by subaccounts with Private Mode enabled, default false. Applies to both
   * `positions` and `dataUpdatedAt`. A leg whose subaccount never synced identity is treated as
   * public.
   */
  includePrivate?: boolean;
  /**
   * Opaque exclusive cursor bound to a non-default `sortBy`, `sortDirection`, and
   * `includePrivate`. Keep all three unchanged while paginating; the server rejects a cursor reused
   * with different values with `CURSOR_FILTER_MISMATCH`.
   */
  cursor?: string;
}

/**
 * Response of `NuanzeClient.getOpenPositions`.
 */
export interface GetNuanzeOpenPositionsResponse {
  /** Current open perpetual legs across all markets, in the requested `sortBy` order. */
  positions: NuanzeOpenPosition[];
  /** Cursor for the next page, or null when exhausted. */
  nextCursor: string | null;
  /**
   * Newest source snapshot among qualifying positions visible under `includePrivate`, or null when
   * none exist.
   */
  dataUpdatedAt: string | null;
  /** When the response was generated, as a UTC ISO 8601 string. */
  asOf: string;
}
