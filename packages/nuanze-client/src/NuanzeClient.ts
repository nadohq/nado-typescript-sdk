import { BigNumberish, toBigNumber } from '@nadohq/shared';
import axios, { AxiosInstance, AxiosResponse } from 'axios';
import {
  mapNuanzeCohortsResponse,
  mapNuanzeCollateralFlowSeriesResponse,
  mapNuanzeCollateralFlowSummaryResponse,
  mapNuanzeCollateralFlowsResponse,
  mapNuanzeFollowedLeaderboardPositionResponse,
  mapNuanzeFollowedLeaderboardResponse,
  mapNuanzeFundingRatesResponse,
  mapNuanzeLeaderboardResponse,
  mapNuanzeMarketByTickerResponse,
  mapNuanzeMarketCandlesResponse,
  mapNuanzeMarketPositioningResponse,
  mapNuanzeMarketPositionsResponse,
  mapNuanzeMarketTradesResponse,
  mapNuanzeMarketsResponse,
  mapNuanzeNewsResponse,
  mapNuanzeOpenPositionsResponse,
  mapNuanzePlatformSummaryResponse,
  mapNuanzeSubaccountLeaderboardPositionResponse,
  mapNuanzeSubaccountLeaderboardResponse,
  mapNuanzeSubaccountStatsResponse,
  mapNuanzeWalletLeaderboardPositionResponse,
  mapNuanzeWalletPnlResponse,
  mapNuanzeWalletPnlSeriesResponse,
  mapNuanzeWalletPositionsResponse,
  mapNuanzeWalletSummaryResponse,
  mapNuanzeWalletTradesResponse,
} from './dataMappers';
import {
  GetNuanzeCohortsResponse,
  GetNuanzeCollateralFlowSeriesParams,
  GetNuanzeCollateralFlowSeriesResponse,
  GetNuanzeCollateralFlowSummaryParams,
  GetNuanzeCollateralFlowSummaryResponse,
  GetNuanzeCollateralFlowsParams,
  GetNuanzeCollateralFlowsResponse,
  GetNuanzeFollowedLeaderboardParams,
  GetNuanzeFollowedLeaderboardPositionParams,
  GetNuanzeFollowedLeaderboardPositionResponse,
  GetNuanzeFollowedLeaderboardResponse,
  GetNuanzeFundingRatesParams,
  GetNuanzeFundingRatesResponse,
  GetNuanzeLeaderboardParams,
  GetNuanzeLeaderboardResponse,
  GetNuanzeMarketByTickerParams,
  GetNuanzeMarketByTickerResponse,
  GetNuanzeMarketCandlesParams,
  GetNuanzeMarketCandlesResponse,
  GetNuanzeMarketPositioningParams,
  GetNuanzeMarketPositioningResponse,
  GetNuanzeMarketPositionsParams,
  GetNuanzeMarketPositionsResponse,
  GetNuanzeMarketTradesParams,
  GetNuanzeMarketTradesResponse,
  GetNuanzeMarketsParams,
  GetNuanzeMarketsResponse,
  GetNuanzeNewsParams,
  GetNuanzeNewsResponse,
  GetNuanzeOpenPositionsParams,
  GetNuanzeOpenPositionsResponse,
  GetNuanzePlatformSummaryParams,
  GetNuanzePlatformSummaryResponse,
  GetNuanzeSubaccountLeaderboardParams,
  GetNuanzeSubaccountLeaderboardPositionParams,
  GetNuanzeSubaccountLeaderboardPositionResponse,
  GetNuanzeSubaccountLeaderboardResponse,
  GetNuanzeSubaccountStatsParams,
  GetNuanzeSubaccountStatsResponse,
  GetNuanzeWalletLeaderboardPositionParams,
  GetNuanzeWalletLeaderboardPositionResponse,
  GetNuanzeWalletPnlParams,
  GetNuanzeWalletPnlResponse,
  GetNuanzeWalletPnlSeriesParams,
  GetNuanzeWalletPnlSeriesResponse,
  GetNuanzeWalletPositionsParams,
  GetNuanzeWalletPositionsResponse,
  GetNuanzeWalletSummaryParams,
  GetNuanzeWalletSummaryResponse,
  GetNuanzeWalletTradesParams,
  GetNuanzeWalletTradesResponse,
  NuanzeMarketSelector,
} from './types/clientTypes';
import { NuanzeServerFailureError } from './types/NuanzeServerFailureError';
import { NuanzeServerMarketPositioningResponse } from './types/serverModelTypes';
import {
  NuanzeServerCohortsResponse,
  NuanzeServerCollateralFlowSeriesResponse,
  NuanzeServerCollateralFlowSummaryResponse,
  NuanzeServerCollateralFlowsResponse,
  NuanzeServerFollowedLeaderboardPositionResponse,
  NuanzeServerFollowedLeaderboardResponse,
  NuanzeServerFundingRatesResponse,
  NuanzeServerLeaderboardResponse,
  NuanzeServerMarketByTickerResponse,
  NuanzeServerMarketCandlesResponse,
  NuanzeServerMarketPositionsResponse,
  NuanzeServerMarketTradesResponse,
  NuanzeServerMarketsResponse,
  NuanzeServerNewsResponse,
  NuanzeServerOpenPositionsResponse,
  NuanzeServerPlatformSummaryResponse,
  NuanzeServerSubaccountLeaderboardPositionResponse,
  NuanzeServerSubaccountLeaderboardResponse,
  NuanzeServerSubaccountStatsResponse,
  NuanzeServerWalletLeaderboardPositionResponse,
  NuanzeServerWalletPnlResponse,
  NuanzeServerWalletPnlSeriesResponse,
  NuanzeServerWalletPositionsResponse,
  NuanzeServerWalletSummaryResponse,
  NuanzeServerWalletTradesResponse,
  isNuanzeServerFailureResponse,
} from './types/serverQueryTypes';

/**
 * Options for constructing a {@link NuanzeClient}.
 */
export interface NuanzeClientOpts {
  /**
   * Base URL of the Nuanze API, including the version segment, e.g. {@link NUANZE_CLIENT_ENDPOINTS}.
   */
  url: string;
}

/**
 * Client for the Nuanze public analytics API: markets, wallets, trades, candles, collateral flows,
 * and positioning.
 *
 * Read-only and credential-free, so unlike the other service clients it takes no wallet client or
 * linked signer. It also sends no `x-nado-client-type` header: Nuanze is a public API that does not
 * attribute traffic per client, and its `Access-Control-Allow-Headers` does not list the header, so
 * sending it would fail CORS preflight in the browser. All operations are GET.
 */
export class NuanzeClient {
  readonly opts: NuanzeClientOpts;
  readonly axiosInstance: AxiosInstance;

  constructor(opts: NuanzeClientOpts) {
    this.opts = opts;
    this.axiosInstance = axios.create({
      // Nuanze is public and answers every origin with `Access-Control-Allow-Origin: *`, which
      // browsers reject for credentialed requests.
      withCredentials: false,
      // We have custom logic to validate response status and create an appropriate error
      validateStatus: () => true,
      // Repeatable `productId` must serialize as `productId=1&productId=2` (OpenAPI explode).
      paramsSerializer: { indexes: null },
    });
  }

  /**
   * Lists published editorial stories, sorted by `publishedAt` descending then `id` descending.
   * Ticker filters include every product for the asset without distinguishing spot from perpetual
   * markets; an optional product ID narrows to one exact product. The opaque cursor is exclusive
   * and bound to normalized filters. Raw article ingestion, scoring, queue, and newsdesk fields are
   * excluded.
   *
   * @throws {NuanzeServerFailureError} With `BAD_REQUEST`, `INVALID_CURSOR`, or
   * `CURSOR_FILTER_MISMATCH` when filters or the cursor are invalid.
   */
  async getNews(
    params: GetNuanzeNewsParams = {},
  ): Promise<GetNuanzeNewsResponse> {
    return mapNuanzeNewsResponse(
      await this.getJson<NuanzeServerNewsResponse>('/news', params),
    );
  }

  /**
   * Gets the active market universe, ordered by `productId` ascending unless `sortBy` picks
   * `marketValue`, `volume24h`, `openInterest`, or `priceChange24hPct`. `sortDirection` defaults
   * server-side per key (`asc` for `productId`, `desc` otherwise) and is sent only when supplied.
   * Markets with a null sort key always come last, and ties break on `productId` ascending. Never
   * truncated, so `count` always equals the length of `markets`. Each market carries its
   * underlying asset's `marketValue`, which several markets can share, so never sum it across
   * markets. Market metadata refreshes about every five minutes and prices about every minute.
   *
   * @throws {NuanzeServerFailureError} With error code `BAD_REQUEST` if a filter or sort value is
   * not documented.
   */
  async getMarkets(
    params: GetNuanzeMarketsParams = {},
  ): Promise<GetNuanzeMarketsResponse> {
    return mapNuanzeMarketsResponse(
      await this.getJson<NuanzeServerMarketsResponse>('/markets', params),
    );
  }

  /**
   * Resolves a market by {@link NuanzeMarketSelector}. Supply at least `ticker` or `productId`;
   * when both are given, `productId` is used for the path segment and `ticker` is ignored.
   * Ticker lookup is case-insensitive and accepts canonical tickers or legacy source symbols.
   * An explicit unavailable venue returns `MARKET_NOT_FOUND`. With no venue, `strictVenue=true`
   * returns `AMBIGUOUS_MARKET` for multi-venue assets; otherwise the primary venue is used. The
   * detail carries the same `marketValue` as the market list.
   *
   * @throws {NuanzeServerFailureError} With `AMBIGUOUS_MARKET` or `BAD_REQUEST` on invalid
   * selectors, and `MARKET_NOT_FOUND` when the selector does not resolve.
   */
  async getMarketByTicker(
    params: GetNuanzeMarketByTickerParams,
  ): Promise<GetNuanzeMarketByTickerResponse> {
    return mapNuanzeMarketByTickerResponse(
      await this.getMarketJson<NuanzeServerMarketByTickerResponse>(params),
    );
  }

  /**
   * Lists the latest funding observation per active perpetual market, refreshed about every five
   * minutes.
   *
   * @throws {NuanzeServerFailureError} With `BAD_REQUEST` if a filter value is invalid.
   */
  async getFundingRates(
    params: GetNuanzeFundingRatesParams = {},
  ): Promise<GetNuanzeFundingRatesResponse> {
    return mapNuanzeFundingRatesResponse(
      await this.getJson<NuanzeServerFundingRatesResponse>(
        '/funding/rates',
        params,
      ),
    );
  }

  /**
   * Gets the account PnL leaderboard. Equity-basis account PnL includes realized and unrealized
   * movement plus funding and is not realized PnL. Pass `viewAs` with an EVM address to also
   * receive that wallet's full row plus rank as `viewer`, computed in the same request without
   * altering pagination; `viewer` is null when `viewAs` is omitted or has no source row.
   *
   * @throws {NuanzeServerFailureError} With `BAD_REQUEST` if a filter value is invalid, or
   * `INVALID_ADDRESS` when `viewAs` is malformed.
   */
  async getLeaderboard(
    params: GetNuanzeLeaderboardParams = {},
  ): Promise<GetNuanzeLeaderboardResponse> {
    return mapNuanzeLeaderboardResponse(
      await this.getJson<NuanzeServerLeaderboardResponse>(
        '/leaderboard',
        params,
      ),
    );
  }

  /**
   * Gets one wallet's leaderboard position by explicit EVM address. Equity-basis account PnL
   * includes realized and unrealized movement plus funding and is not realized PnL. `item` is
   * null only when the wallet leaderboard source row is absent; `rank` is the global rank in
   * the unfiltered leaderboard, independent of collection `limit` and `offset`. For an inline
   * lookup scoped to a ranked page, `getLeaderboard` accepts `viewAs` instead.
   *
   * @throws {NuanzeServerFailureError} With `BAD_REQUEST` if a filter value is invalid, or
   * `INVALID_ADDRESS` when the address is malformed.
   */
  async getWalletLeaderboardPosition(
    params: GetNuanzeWalletLeaderboardPositionParams,
  ): Promise<GetNuanzeWalletLeaderboardPositionResponse> {
    const { address, ...query } = params;
    return mapNuanzeWalletLeaderboardPositionResponse(
      await this.getJson<NuanzeServerWalletLeaderboardPositionResponse>(
        `/leaderboard/wallets/${encodeURIComponent(address)}`,
        query,
      ),
    );
  }

  /**
   * Gets the global public leaderboard of subaccounts. Results are sorted by equity-basis account
   * PnL descending with nulls last. Username, display name, and avatar URL are null when
   * unavailable.
   * `globalRank` is independent of the active privacy and trading filters, while each item's
   * `filteredRank` is its position under them, counted across pages. Pagination uses a
   * filter-bound opaque cursor. Pass `viewAs` with a bytes32 subaccount hex to also receive that
   * subaccount's `filteredRank` plus full item as `viewer` without altering pagination: `viewer`
   * is null when `viewAs` is omitted or has no source row, and a filter-excluded row keeps its
   * item with `filteredRank` null.
   * Pass `tradingStyle` to keep only subaccounts carrying that trading-style label: `totalCount`
   * and every `filteredRank` then count within the label, and the cursor is bound to it. Every
   * item carries its own `tradingStyle`, which covers the label's 90-day window whatever the
   * `timeframe`.
   * `tradingStyleCounts` gives the size of every label in the same response: each count is the
   * `totalCount` this request would report with `tradingStyle` set to that label, under the same
   * `timeframe` and `include*` filters and whichever label the request itself selects.
   *
   * @throws {NuanzeServerFailureError} With `BAD_REQUEST`, `INVALID_CURSOR`,
   * `CURSOR_FILTER_MISMATCH`, or `INVALID_SUBACCOUNT` when filters, the cursor, or `viewAs`
   * are invalid.
   */
  async getSubaccountLeaderboard(
    params: GetNuanzeSubaccountLeaderboardParams = {},
  ): Promise<GetNuanzeSubaccountLeaderboardResponse> {
    return mapNuanzeSubaccountLeaderboardResponse(
      await this.getJson<NuanzeServerSubaccountLeaderboardResponse>(
        '/leaderboard/subaccounts',
        params,
      ),
    );
  }

  /**
   * Gets one subaccount's leaderboard position by explicit bytes32 subaccount hex
   * (the SDK `subaccountToHex` form). `item.globalRank` reflects the subaccount's true position
   * across the full leaderboard, independent of the `includePrivate`, `includeUntraded`,
   * `includeUnclaimed`, and `tradingStyle` filters, while `filteredRank` uses the request's active
   * filters: an absent source row yields `filteredRank` null with `item` null, an existing but
   * filter-excluded row keeps its full item with `filteredRank` null, and an included row
   * carries both ranks. For an inline lookup scoped to a ranked page,
   * `getSubaccountLeaderboard` accepts `viewAs` instead.
   *
   * @throws {NuanzeServerFailureError} With `BAD_REQUEST` when filters are invalid, or
   * `INVALID_SUBACCOUNT` when the subaccount hex is malformed.
   */
  async getSubaccountLeaderboardPosition(
    params: GetNuanzeSubaccountLeaderboardPositionParams,
  ): Promise<GetNuanzeSubaccountLeaderboardPositionResponse> {
    const { subaccountHex, ...query } = params;
    return mapNuanzeSubaccountLeaderboardPositionResponse(
      await this.getJson<NuanzeServerSubaccountLeaderboardPositionResponse>(
        `/leaderboard/subaccounts/${encodeURIComponent(subaccountHex)}`,
        query,
      ),
    );
  }

  /**
   * Gets every trader stat card for one subaccount by explicit bytes32 subaccount hex
   * (the SDK `subaccountToHex` form): leaderboard rank and window PnL, snapshot volume,
   * average leverage over current isolated perp legs, best/worst close-event trade in the
   * window, point-in-time long/short bias from current open perp legs, and the most-traded
   * market. Best/worst trade, leverage, bias percentages, and most-traded market are null
   * when the subaccount has no closes, isolated margin, open positions, or activity rows
   * respectively. `tradingStyle` is the subaccount's trading-style label and
   * `tradingStyleBreakdown` the hold-time counts behind it; neither follows `timeframe`, both
   * always cover the label's own 90-day window and are recomputed about every six hours.
   *
   * @throws {NuanzeServerFailureError} With `BAD_REQUEST` when the timeframe is invalid,
   * `INVALID_SUBACCOUNT` when the subaccount hex is malformed, or `WALLET_NOT_FOUND` when
   * the hex is unknown.
   */
  async getSubaccountStats(
    params: GetNuanzeSubaccountStatsParams,
  ): Promise<GetNuanzeSubaccountStatsResponse> {
    const { subaccountHex, ...query } = params;
    return mapNuanzeSubaccountStatsResponse(
      await this.getJson<NuanzeServerSubaccountStatsResponse>(
        `/subaccounts/${encodeURIComponent(subaccountHex)}`,
        query,
      ),
    );
  }

  /**
   * Gets platform activity summary from five-minute aggregates.
   *
   * @throws {NuanzeServerFailureError} With `BAD_REQUEST` if the window is not a documented value.
   */
  async getPlatformSummary(
    params: GetNuanzePlatformSummaryParams = {},
  ): Promise<GetNuanzePlatformSummaryResponse> {
    return mapNuanzePlatformSummaryResponse(
      await this.getJson<NuanzeServerPlatformSummaryResponse>(
        '/platform/summary',
        params,
      ),
    );
  }

  /**
   * Gets the six fixed wallet cohorts of the nuanze.co cohorts page. Every wallet that has traded
   * belongs to exactly one, chosen by its lifetime equity-basis account PnL summed across its
   * subaccounts: `extremely_profitable` [1,000,000, +inf), `very_profitable` [100,000, 1,000,000),
   * `profitable` [0, 100,000), `unprofitable` [-100,000, 0), `very_unprofitable` [-1,000,000,
   * -100,000), and `rekt` (-inf, -1,000,000), the same cohorts as `getMarketPositioning` with
   * `groupBy: 'cohort'`. All six are always returned in that order, each with PnL totals,
   * profit/loss wallet counts, lifetime trades, and the members' current open perp notional split
   * long/short; `longPct` and `shortPct` are null when the cohort is flat. `series` samples the
   * cohort's long percentage every four hours over the last 30 days, oldest first. Membership and
   * aggregates refresh about every five minutes, series points every four hours.
   */
  async getCohorts(): Promise<GetNuanzeCohortsResponse> {
    return mapNuanzeCohortsResponse(
      await this.getJson<NuanzeServerCohortsResponse>('/cohorts'),
    );
  }

  /**
   * Gets a keyset-paginated leaderboard for every subaccount a supplied bytes32 subaccount actively
   * follows, sorted by PnL descending with nulls last. The follower does not need a claimed
   * username. Subaccounts with no PnL in the window are included by default with null PnL/rank,
   * zero counts, and no products. Private subaccounts are excluded unless `includePrivate=true`.
   * Each item's `filteredRank` is its position among the follower's filter-passing followed
   * subaccounts, counted across pages; `globalRank` stays global. Pass `viewAs` with a bytes32 subaccount hex to also receive that followed subaccount's
   * `filteredRank` (counted among the follower's filter-passing followed subaccounts) plus full
   * item as `viewer` without altering pagination: `viewer` is null when `viewAs` is omitted or
   * the follower does not actively follow that subaccount, and a filter-excluded followed row
   * keeps its item with `filteredRank` null.
   * Pass `tradingStyle` to keep only followed subaccounts carrying that trading-style label:
   * every `filteredRank` then counts within the label, and the cursor is bound to it.
   * `tradingStyleCounts` gives the size of every label in the same response: how many followed
   * subaccounts this request would list for each label, under the same `timeframe` and
   * `include*` filters and whichever label the request itself selects.
   *
   * @throws {NuanzeServerFailureError} With `BAD_REQUEST`, `INVALID_CURSOR`,
   * `CURSOR_FILTER_MISMATCH`, or `INVALID_SUBACCOUNT` when params, the cursor, the follower
   * hex, or `viewAs` are invalid.
   */
  async getFollowedLeaderboard(
    params: GetNuanzeFollowedLeaderboardParams,
  ): Promise<GetNuanzeFollowedLeaderboardResponse> {
    return mapNuanzeFollowedLeaderboardResponse(
      await this.getJson<NuanzeServerFollowedLeaderboardResponse>(
        '/wallets/leaderboard',
        params,
      ),
    );
  }

  /**
   * Gets one followed subaccount's position within a follower's leaderboard. `subaccountHex`
   * identifies the follower whose active follow graph is ranked and `viewAs` the followed
   * subaccount to position, both as bytes32 subaccount hex (the SDK `subaccountToHex` form).
   * `item.globalRank` reflects the subaccount's true position across the full global subaccount
   * leaderboard, independent of the follow graph and of the `includeUntraded`, `includePrivate`,
   * `includeUnclaimed`, and `tradingStyle` filters, while `filteredRank` counts only the follower's
   * followed subaccounts passing the request's active filters (with `tradingStyle` set, one
   * carrying another label, or none, is excluded): a subaccount the follower does not follow yields
   * `filteredRank` null with `item` null, an existing but filter-excluded followed row keeps its
   * full item with `filteredRank` null, and an included row carries both ranks. For an inline
   * lookup scoped to a ranked page, `getFollowedLeaderboard` accepts `viewAs` instead.
   *
   * @throws {NuanzeServerFailureError} With `BAD_REQUEST` when the timeframe or filters are
   * invalid, or `INVALID_SUBACCOUNT` when either subaccount hex is malformed.
   */
  async getFollowedLeaderboardPosition(
    params: GetNuanzeFollowedLeaderboardPositionParams,
  ): Promise<GetNuanzeFollowedLeaderboardPositionResponse> {
    const { viewAs, ...query } = params;
    return mapNuanzeFollowedLeaderboardPositionResponse(
      await this.getJson<NuanzeServerFollowedLeaderboardPositionResponse>(
        `/wallets/leaderboard/followed/${encodeURIComponent(viewAs)}`,
        query,
      ),
    );
  }

  /**
   * Gets replica-backed wallet analytics. Without `subaccountName`, latest cumulative values are
   * selected per known subaccount and then summed. The response is a snapshot and does not claim
   * live health, withdrawable collateral, open-order, or signer state. `wins`, `losses`, and
   * `winRate` are lifetime; `windowWins`, `windowLosses`, and `windowWinRate` cover `pnlWindow`
   * with the day bounds the leaderboards use, so they agree with the leaderboard row for the same
   * timeframe.
   *
   * @throws {NuanzeServerFailureError} With `INVALID_ADDRESS` or `BAD_REQUEST` on invalid input,
   * and `WALLET_NOT_FOUND` when the address has no wallet data.
   */
  async getWalletSummary(
    params: GetNuanzeWalletSummaryParams,
  ): Promise<GetNuanzeWalletSummaryResponse> {
    const { address, ...query } = params;
    return mapNuanzeWalletSummaryResponse(
      await this.getJson<NuanzeServerWalletSummaryResponse>(
        `/wallets/${encodeURIComponent(address)}`,
        query,
      ),
    );
  }

  /**
   * Lists at most 500 current replica position rows across all known subaccounts by default. Rows
   * remain per subaccount. Spot rows are excluded unless `includeSpot=true`. This is not an
   * execution-grade live feed.
   *
   * @throws {NuanzeServerFailureError} With `INVALID_ADDRESS` or `BAD_REQUEST` on invalid input,
   * and `WALLET_NOT_FOUND` when the address has no wallet data.
   */
  async getWalletPositions(
    params: GetNuanzeWalletPositionsParams,
  ): Promise<GetNuanzeWalletPositionsResponse> {
    const { address, ...query } = params;
    return mapNuanzeWalletPositionsResponse(
      await this.getJson<NuanzeServerWalletPositionsResponse>(
        `/wallets/${encodeURIComponent(address)}/positions`,
        query,
      ),
    );
  }

  /**
   * Lists market trades for a {@link NuanzeMarketSelector}: one taker-side row per match, sorted
   * by `matchedAt` then `id` descending. Supply at least `ticker` or `productId`; when both are
   * given, `productId` is used for the path segment and `ticker` is ignored. The exclusive cursor
   * is bound to operation and normalized filters. `from` is inclusive and `to` exclusive. Wallet
   * identity is absent.
   *
   * @throws {NuanzeServerFailureError} With `AMBIGUOUS_MARKET`, `INVALID_CURSOR`,
   * `CURSOR_FILTER_MISMATCH`, `RANGE_TOO_LARGE`, or `BAD_REQUEST` on invalid input, and
   * `MARKET_NOT_FOUND` when the selector does not resolve.
   */
  async getMarketTrades(
    params: GetNuanzeMarketTradesParams,
  ): Promise<GetNuanzeMarketTradesResponse> {
    return mapNuanzeMarketTradesResponse(
      await this.getMarketJson<NuanzeServerMarketTradesResponse>(
        params,
        '/trades',
      ),
    );
  }

  /**
   * Lists market candles for a {@link NuanzeMarketSelector}. Supply at least `ticker` or
   * `productId`; when both are given, `productId` is used for the path segment and `ticker` is
   * ignored. Source storage is 1h; 4h and 1d are UTC-aligned rollups and missing bars are not
   * interpolated. The newest `limit` matching bars are selected and returned oldest-to-newest,
   * at most 750, with no pagination. A current bucket has `complete=false`.
   *
   * @throws {NuanzeServerFailureError} With `UNSUPPORTED_INTERVAL`, `RANGE_TOO_LARGE`,
   * `AMBIGUOUS_MARKET`, or `BAD_REQUEST` on invalid input, and `MARKET_NOT_FOUND` when the
   * selector does not resolve.
   */
  async getMarketCandles(
    params: GetNuanzeMarketCandlesParams,
  ): Promise<GetNuanzeMarketCandlesResponse> {
    return mapNuanzeMarketCandlesResponse(
      await this.getMarketJson<NuanzeServerMarketCandlesResponse>(
        params,
        '/candles',
      ),
    );
  }

  /**
   * Lists wallet-owned maker and taker execution rows, sorted by `matchedAt` then `id` descending.
   * The cursor is exclusive and filter-bound. `from` is inclusive and `to` exclusive.
   *
   * @throws {NuanzeServerFailureError} With `INVALID_ADDRESS`, `INVALID_CURSOR`,
   * `CURSOR_FILTER_MISMATCH`, `RANGE_TOO_LARGE`, or `BAD_REQUEST` on invalid input, and
   * `WALLET_NOT_FOUND` when the address has no wallet data.
   */
  async getWalletTrades(
    params: GetNuanzeWalletTradesParams,
  ): Promise<GetNuanzeWalletTradesResponse> {
    const { address, ...query } = params;
    return mapNuanzeWalletTradesResponse(
      await this.getJson<NuanzeServerWalletTradesResponse>(
        `/wallets/${encodeURIComponent(address)}/trades`,
        query,
      ),
    );
  }

  /**
   * Gets wallet account PnL. 24h is rolling and uses hourly snapshots with a daily fallback
   * baseline. Longer windows use daily snapshots; `all` starts at earliest coverage. PnL includes
   * realized and unrealized movement plus funding.
   *
   * @throws {NuanzeServerFailureError} With `INVALID_ADDRESS` or `BAD_REQUEST` on invalid input,
   * and `WALLET_NOT_FOUND` when the address has no wallet data.
   */
  async getWalletPnl(
    params: GetNuanzeWalletPnlParams,
  ): Promise<GetNuanzeWalletPnlResponse> {
    const { address, ...query } = params;
    return mapNuanzeWalletPnlResponse(
      await this.getJson<NuanzeServerWalletPnlResponse>(
        `/wallets/${encodeURIComponent(address)}/pnl`,
        query,
      ),
    );
  }

  /**
   * Gets a wallet account series of at most 1,000 deterministically sampled points ordered by
   * timestamp. Series contain a boundary anchor and a carried-forward request-time tip; synthetic
   * points are identified. Latest buckets may be provisional.
   *
   * @throws {NuanzeServerFailureError} With `INVALID_ADDRESS` or `BAD_REQUEST` on invalid input,
   * and `WALLET_NOT_FOUND` when the address has no wallet data.
   */
  async getWalletPnlSeries(
    params: GetNuanzeWalletPnlSeriesParams,
  ): Promise<GetNuanzeWalletPnlSeriesResponse> {
    const { address, ...query } = params;
    return mapNuanzeWalletPnlSeriesResponse(
      await this.getJson<NuanzeServerWalletPnlSeriesResponse>(
        `/wallets/${encodeURIComponent(address)}/pnl/series`,
        query,
      ),
    );
  }

  /**
   * Lists public collateral events, sorted by timestamp then `id` descending. Repeated `productId`
   * uses OR semantics. `minUsd` excludes unvalued events; without it unvalued events remain.
   *
   * @throws {NuanzeServerFailureError} With `BAD_REQUEST`, `INVALID_CURSOR`, or
   * `CURSOR_FILTER_MISMATCH` when filters or the cursor are invalid.
   */
  async getCollateralFlows(
    params: GetNuanzeCollateralFlowsParams = {},
  ): Promise<GetNuanzeCollateralFlowsResponse> {
    return mapNuanzeCollateralFlowsResponse(
      await this.getJson<NuanzeServerCollateralFlowsResponse>('/flows', params),
    );
  }

  /**
   * Gets collateral flow aggregates: deposited, withdrawn, net, and gross, with valuation coverage
   * and a prior equal-window comparison. `all` has no prior window.
   *
   * @throws {NuanzeServerFailureError} With `BAD_REQUEST` if a filter value is invalid.
   */
  async getCollateralFlowSummary(
    params: GetNuanzeCollateralFlowSummaryParams = {},
  ): Promise<GetNuanzeCollateralFlowSummaryResponse> {
    return mapNuanzeCollateralFlowSummaryResponse(
      await this.getJson<NuanzeServerCollateralFlowSummaryResponse>(
        '/flows/summary',
        params,
      ),
    );
  }

  /**
   * Gets collateral flow series of at most 1,000 UTC buckets. Allowed timeframe/bucket pairs are
   * 24h/hour, 7d/hour or day (default hour), 30d/day, and all/day.
   *
   * @throws {NuanzeServerFailureError} With `UNSUPPORTED_BUCKET` or `BAD_REQUEST` when the pair or
   * filters are invalid.
   */
  async getCollateralFlowSeries(
    params: GetNuanzeCollateralFlowSeriesParams = {},
  ): Promise<GetNuanzeCollateralFlowSeriesResponse> {
    return mapNuanzeCollateralFlowSeriesResponse(
      await this.getJson<NuanzeServerCollateralFlowSeriesResponse>(
        '/flows/series',
        params,
      ),
    );
  }

  /**
   * Gets privacy-preserving aggregate positioning for an active perpetual identified by
   * {@link NuanzeMarketSelector}. Supply at least `ticker` or `productId`; when both are given,
   * `productId` is used for the path segment and `ticker` is ignored. Cross and isolated legs
   * are summed within owner/subaccount/product before direction classification. Every cell
   * requires at least 20 distinct contributing owners. No identity, individual position, entry
   * price, PnL, margin, or leverage fields are returned.
   *
   * @throws {NuanzeServerFailureError} With `AMBIGUOUS_MARKET` or `BAD_REQUEST` on invalid input,
   * and `MARKET_NOT_FOUND` when the selector does not resolve to a perp.
   */
  async getMarketPositioning(
    params: GetNuanzeMarketPositioningParams,
  ): Promise<GetNuanzeMarketPositioningResponse> {
    return mapNuanzeMarketPositioningResponse(
      await this.getMarketJson<NuanzeServerMarketPositioningResponse>(
        params,
        '/positioning',
      ),
    );
  }

  /**
   * Lists open perpetual position legs for a market identified by {@link NuanzeMarketSelector}.
   * Supply at least `ticker` or `productId`; when both are given, `productId` is used for the
   * path segment and `ticker` is ignored. Results default to absolute notional descending and
   * can be ordered by signed unrealized PnL, absolute base amount, entry price, margin or
   * estimated liquidation price in either direction; legs with no value for the ordering field
   * come last in both. Spot markets are not supported. Legs below $10 absolute notional are
   * excluded. Legs owned by Private Mode subaccounts are excluded from `positions`, `totalCount`
   * and `dataUpdatedAt` unless `includePrivate=true`; a leg whose subaccount never synced identity
   * is treated as public.
   *
   * Filters combine with AND: `side`, `pnl`, `minEntryPrice`/`maxEntryPrice`, `minNotional`,
   * `search`, `followedBy`, `cohort` and `leaderboardMaxRank` (with `leaderboardTimeframe`).
   * `totalCount` is the number of legs that pass them, on every page. Cursors are bound to the
   * resolved product, non-default sorting, `includePrivate` and every filter supplied, so keep
   * them unchanged while paginating.
   *
   * Wallet addresses, nullable synced usernames, display names, and avatar URLs, and signed exact
   * base amounts are returned. Isolated positions include effective leverage computed by Nuanze;
   * cross positions return null leverage. `liquidationPrice` is an estimate that moves this
   * market alone and holds the subaccount's other balances still; it is null when it cannot be
   * estimated. `cohort` is the lifetime-PnL cohort of the leg's wallet and `tradingStyle` the
   * trading-style label of its parent subaccount, each null when there is none.
   *
   * @throws {NuanzeServerFailureError} With `AMBIGUOUS_MARKET`, `INVALID_CURSOR`,
   * `CURSOR_FILTER_MISMATCH`, or `BAD_REQUEST` on invalid input, and `MARKET_NOT_FOUND` when the
   * selector does not resolve to a perp.
   */
  async getMarketPositions(
    params: GetNuanzeMarketPositionsParams,
  ): Promise<GetNuanzeMarketPositionsResponse> {
    const { minEntryPrice, maxEntryPrice, minNotional, ...rest } = params;
    // Sent in plain notation: the API rejects an exponent, which `toString` produces for very
    // small and very large values.
    const query = {
      ...rest,
      minEntryPrice: toDecimalQuery(minEntryPrice),
      maxEntryPrice: toDecimalQuery(maxEntryPrice),
      minNotional: toDecimalQuery(minNotional),
    };
    return mapNuanzeMarketPositionsResponse(
      await this.getMarketJson<NuanzeServerMarketPositionsResponse>(
        query,
        '/positions',
      ),
    );
  }

  /**
   * Lists current open perpetual position legs across every market, by signed unrealized PnL
   * (`sortBy: 'pnl'`, the default) or absolute USD notional (`sortBy: 'notional'`).
   * `sortDirection` applies to the chosen key: for PnL, descending returns the largest gainers and
   * ascending the largest losers. Cursors are bound to `sortDirection`, `includePrivate`, and a
   * non-default `sortBy`, so keep them unchanged while paginating. This is a latest indexed
   * snapshot with no timeframe. Legs below $10 absolute notional are excluded.
   * Legs owned by Private Mode subaccounts are excluded from both `positions` and `dataUpdatedAt`
   * unless `includePrivate=true`; a leg whose subaccount never synced identity is treated as
   * public. Each row includes market identity, nullable synced username, display name, and avatar
   * URL, and its source snapshot timestamp.
   * Isolated positions include effective leverage computed by Nuanze; cross positions return
   * null leverage. `tradingStyle` is the trading-style label of the leg's parent subaccount, null
   * when it has none.
   *
   * @throws {NuanzeServerFailureError} With `INVALID_CURSOR`, `CURSOR_FILTER_MISMATCH`, or
   * `BAD_REQUEST` when the query or cursor is invalid.
   */
  async getOpenPositions(
    params: GetNuanzeOpenPositionsParams = {},
  ): Promise<GetNuanzeOpenPositionsResponse> {
    return mapNuanzeOpenPositionsResponse(
      await this.getJson<NuanzeServerOpenPositionsResponse>(
        '/positions',
        params,
      ),
    );
  }

  /**
   * Performs a GET against `{baseUrl}{path}` and classifies the status before returning the body.
   */
  private async getJson<T>(path: string, params?: object): Promise<T> {
    return this.requestJson<T>(path, { params });
  }

  private async getMarketJson<T>(
    params: NuanzeMarketSelector & object,
    suffix = '',
  ): Promise<T> {
    const { productId, ticker, ...query } = params;
    const selector = productId ?? ticker;
    if (selector === undefined) {
      throw new Error('A market ticker or productId is required.');
    }
    return this.getJson<T>(
      `/markets/${encodeURIComponent(selector.toString())}${suffix}`,
      query,
    );
  }

  private async requestJson<T>(
    path: string,
    config: { params?: object } = {},
  ): Promise<T> {
    const response = await this.axiosInstance.request<T>({
      method: 'GET',
      url: `${this.opts.url}${path}`,
      ...config,
    });
    this.checkResponseStatus(response);
    return response.data;
  }

  /**
   * Validates the HTTP status before interpreting the body. Nuanze maps every domain failure onto a
   * non-2xx status carrying a failure envelope, so anything else is a transport-level error.
   */
  private checkResponseStatus(response: AxiosResponse<unknown>) {
    if (response.status >= 200 && response.status < 300) {
      return;
    }
    if (isNuanzeServerFailureResponse(response.data)) {
      throw new NuanzeServerFailureError(response.data, response.status);
    }
    throw new Error(
      `Unexpected response from Nuanze: ${response.status} ${response.statusText}. Data: ${JSON.stringify(response.data)}`,
    );
  }
}

/**
 * Writes a decimal query value in plain notation, or leaves it out when not supplied.
 */
function toDecimalQuery(value: BigNumberish | undefined): string | undefined {
  return value === undefined ? undefined : toBigNumber(value).toFixed();
}
