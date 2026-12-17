/**
 * Leaderboard ranking metric.
 * - `pnl` ranks by absolute PnL value
 * - `roi` ranks by percentage ROI value
 * - `volume` ranks by trading volume
 * - `liquidation` ranks by liquidation count
 * - `balance` ranks by spot balance
 */
export type IndexerLeaderboardRankType =
  | 'pnl'
  | 'roi'
  | 'volume'
  | 'liquidation'
  | 'balance';

/**
 * Every {@link IndexerTraderVolumeTier} the API can report: 1 Breeze, 2 Gust, 3 Wind, 4 Storm, and
 * 5 Tornado.
 */
export const INDEXER_TRADER_VOLUME_TIERS = [1, 2, 3, 4, 5] as const;

/**
 * Weekly trader volume tier.
 */
export type IndexerTraderVolumeTier =
  (typeof INDEXER_TRADER_VOLUME_TIERS)[number];
