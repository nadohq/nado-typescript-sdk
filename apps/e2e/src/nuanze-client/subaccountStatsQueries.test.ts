import {
  GetNuanzeSubaccountStatsResponse,
  NUANZE_LEADERBOARD_TIMEFRAMES,
  NUANZE_TRADING_STYLES,
  NuanzeServerFailureError,
  NuanzeSubaccountCloseTrade,
  NuanzeTradingStyleBreakdown,
} from '@nadohq/nuanze-client';
import BigNumber from 'bignumber.js';
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import {
  assertBigNumberFinite,
  assertBigNumberNonNegative,
  assertEnumMember,
  assertHexString,
  assertNonEmptyString,
  assertNonNegativeInteger,
  assertNumber,
} from '../utils/assertions';
import { debugPrint } from '../utils/debugPrint';
import { createTestContext } from '../utils/runWithContext';
import { TEST_TIMEOUTS } from '../utils/testConstants';
import { RunContext } from '../utils/types';

/** UTC ISO 8601 with a required `Z`, as the Nuanze contract specifies. */
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
/** Well-formed bytes32 hex that belongs to no subaccount. */
const ABSENT_SUBACCOUNT_HEX =
  '0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';
/** Long and short shares are each rounded to 2dp, so their sum may drift by one cent. */
const PCT_SUM_TOLERANCE = 0.01;

void describe(
  '[nuanze-client]: subaccount stats',
  { timeout: TEST_TIMEOUTS.DEFAULT },
  () => {
    let ctx: RunContext;

    before(() => {
      ctx = createTestContext();
    });

    void test('returns stat cards consistent with the subaccount leaderboard', async () => {
      const timeframe = '7d' as const;
      const collection = await ctx.nuanze.getSubaccountLeaderboard({
        timeframe,
        limit: 1,
      });
      const ranked = collection.items[0];
      assert.ok(ranked, 'subaccount leaderboard should contain an item');

      const response = await ctx.nuanze.getSubaccountStats({
        subaccountHex: ranked.subaccountHex,
        timeframe,
      });
      debugPrint('Subaccount stats', response);

      assertSubaccountStatsResponseShape(response);
      assert.equal(response.timeframe, timeframe);
      assert.equal(response.subaccountHex, ranked.subaccountHex);
      assert.equal(
        response.owner,
        ranked.subaccountHex.slice(0, 42),
        'owner should be the first 20 bytes of the subaccount hex',
      );
      assert.equal(response.globalRank, ranked.globalRank);
      assert.ok(response.pnl, 'a ranked subaccount should have PnL');
      assert.ok(ranked.pnl, 'a ranked item should have PnL');
      assert.ok(
        response.pnl.eq(ranked.pnl),
        'pnl should match the leaderboard row',
      );
      assert.ok(ranked.volume, 'a ranked item should have volume');
      assert.ok(
        response.windowVolume.eq(ranked.volume),
        'windowVolume should match the leaderboard row volume',
      );
    });

    void test('returns the trading style with the hold-time counts behind it', async (context) => {
      const collection = await ctx.nuanze.getSubaccountLeaderboard({
        timeframe: '30d',
        limit: 50,
      });
      const labelled = collection.items.find(
        (item) => item.tradingStyle !== null,
      );
      if (!labelled?.tradingStyle) {
        context.skip('no subaccount on the first page carries a trading style');
        return;
      }

      // The label covers its own 90-day window, so it must not follow `timeframe`.
      const [day, allTime] = await Promise.all([
        ctx.nuanze.getSubaccountStats({
          subaccountHex: labelled.subaccountHex,
          timeframe: '24h',
        }),
        ctx.nuanze.getSubaccountStats({
          subaccountHex: labelled.subaccountHex,
          timeframe: 'all',
        }),
      ]);
      debugPrint('Subaccount trading style', {
        tradingStyle: day.tradingStyle,
        tradingStyleBreakdown: day.tradingStyleBreakdown,
      });

      for (const response of [day, allTime]) {
        assertSubaccountStatsResponseShape(response);
        assert.equal(
          response.tradingStyle,
          labelled.tradingStyle,
          'tradingStyle should match the leaderboard row',
        );
        assert.ok(
          response.tradingStyleBreakdown,
          'a labelled subaccount should have a breakdown',
        );
        assert.ok(
          response.tradingStyleBreakdown.positionsCounted >= 5,
          'a label needs at least 5 counted positions',
        );
      }
      // Compared only within one recompute: the counts advance about every six hours.
      if (
        day.tradingStyleBreakdown?.asOf === allTime.tradingStyleBreakdown?.asOf
      ) {
        assert.deepEqual(
          day.tradingStyleBreakdown,
          allTime.tradingStyleBreakdown,
          'the breakdown should not depend on timeframe',
        );
      }
    });

    void test('rejects malformed and unknown subaccount identifiers', async () => {
      try {
        await ctx.nuanze.getSubaccountStats({
          subaccountHex: 'not-a-subaccount',
        });
        assert.fail(
          'expected INVALID_SUBACCOUNT for a malformed subaccount hex',
        );
      } catch (error) {
        assert.ok(
          error instanceof NuanzeServerFailureError,
          'should throw NuanzeServerFailureError',
        );
        assert.equal(error.errorCode, 'INVALID_SUBACCOUNT');
        assert.equal(error.httpStatus, 400);
        assertNonEmptyString(error.requestId, 'error.requestId');
      }

      try {
        await ctx.nuanze.getSubaccountStats({
          subaccountHex: ABSENT_SUBACCOUNT_HEX,
        });
        assert.fail('expected WALLET_NOT_FOUND for an unknown subaccount hex');
      } catch (error) {
        assert.ok(
          error instanceof NuanzeServerFailureError,
          'should throw NuanzeServerFailureError',
        );
        assert.equal(error.errorCode, 'WALLET_NOT_FOUND');
        assert.equal(error.httpStatus, 404);
        assertNonEmptyString(error.requestId, 'error.requestId');
      }
    });
  },
);

function assertSubaccountStatsResponseShape(
  response: GetNuanzeSubaccountStatsResponse,
): void {
  assert.match(response.asOf, ISO_UTC, 'asOf should be a UTC ISO timestamp');
  assertEnumMember(
    response.timeframe,
    NUANZE_LEADERBOARD_TIMEFRAMES,
    'timeframe',
  );
  assertHexString(response.subaccountHex, 'subaccountHex');
  assert.match(
    response.subaccountHex,
    /^0x[0-9a-f]{64}$/,
    'subaccountHex should be lowercase bytes32',
  );
  assert.match(
    response.owner,
    /^0x[0-9a-f]{40}$/,
    'owner should be a lowercase address',
  );
  assertNonEmptyString(response.subaccountName, 'subaccountName');

  assertNonNegativeInteger(response.wins, 'wins');
  assertNonNegativeInteger(response.losses, 'losses');
  assertNonNegativeInteger(response.trades, 'trades');
  assertNonNegativeInteger(response.productCount, 'productCount');
  assert.equal(
    response.productCount,
    response.productIds.length,
    'productCount should equal productIds.length',
  );
  if (response.winRate !== null) {
    assertBigNumberFinite(response.winRate, 'winRate');
  }
  for (const [field, rank] of [
    ['globalRank', response.globalRank],
    ['filteredRank', response.filteredRank],
  ] as const) {
    if (rank !== null) {
      assertNumber(rank, field);
      assert.ok(rank >= 1, `${field} should be >= 1`);
    }
  }

  assertBigNumberNonNegative(response.cumulativeVolume, 'cumulativeVolume');
  assertBigNumberNonNegative(response.windowVolume, 'windowVolume');
  assert.ok(
    response.windowVolume.lte(response.cumulativeVolume),
    'windowVolume should not exceed cumulativeVolume',
  );
  assertBigNumberFinite(response.windowPnl, 'windowPnl');
  if (response.averageLeverage !== null) {
    assertBigNumberNonNegative(response.averageLeverage, 'averageLeverage');
  }

  if (response.bestTrade !== null) {
    assertCloseTradeShape(response.bestTrade, 'bestTrade');
  }
  if (response.worstTrade !== null) {
    assertCloseTradeShape(response.worstTrade, 'worstTrade');
  }
  if (response.bestTrade !== null && response.worstTrade !== null) {
    assert.ok(
      response.bestTrade.realizedPnl.gte(response.worstTrade.realizedPnl),
      'bestTrade should not realize less than worstTrade',
    );
  }

  const bias = response.longShortBias;
  assertBigNumberNonNegative(bias.longNotional, 'longShortBias.longNotional');
  assertBigNumberNonNegative(bias.shortNotional, 'longShortBias.shortNotional');
  assert.equal(
    bias.longPct === null,
    bias.shortPct === null,
    'longShortBias.longPct and shortPct should be null together',
  );
  if (bias.longPct !== null && bias.shortPct !== null) {
    assertPct(bias.longPct, 'longShortBias.longPct');
    assertPct(bias.shortPct, 'longShortBias.shortPct');
    assert.ok(
      bias.longPct.plus(bias.shortPct).minus(100).abs().lte(PCT_SUM_TOLERANCE),
      'longShortBias percentages should add up to 100',
    );
  }

  if (response.tradingStyle !== null) {
    assertEnumMember(
      response.tradingStyle,
      NUANZE_TRADING_STYLES,
      'tradingStyle',
    );
  }
  if (response.tradingStyleBreakdown === null) {
    assert.equal(
      response.tradingStyle,
      null,
      'tradingStyle should be null without a breakdown',
    );
  } else {
    assertTradingStyleBreakdownShape(
      response.tradingStyleBreakdown,
      'tradingStyleBreakdown',
    );
  }

  if (response.mostTradedMarket !== null) {
    assertNonNegativeInteger(
      response.mostTradedMarket.productId,
      'mostTradedMarket.productId',
    );
    assertNonEmptyString(
      response.mostTradedMarket.ticker,
      'mostTradedMarket.ticker',
    );
    assertNonNegativeInteger(
      response.mostTradedMarket.trades,
      'mostTradedMarket.trades',
    );
    assertBigNumberNonNegative(
      response.mostTradedMarket.volume,
      'mostTradedMarket.volume',
    );
  }
}

/**
 * Hold-time buckets are contiguous from zero, the last one is open-ended, and their positions add
 * up to `positionsCounted`.
 */
function assertTradingStyleBreakdownShape(
  breakdown: NuanzeTradingStyleBreakdown,
  label: string,
): void {
  assertNonNegativeInteger(breakdown.windowDays, `${label}.windowDays`);
  assert.ok(breakdown.windowDays >= 1, `${label}.windowDays should be >= 1`);
  assertNonNegativeInteger(
    breakdown.positionsCounted,
    `${label}.positionsCounted`,
  );
  assert.match(breakdown.asOf, ISO_UTC, `${label}.asOf`);

  const buckets = breakdown.holdTimeBuckets;
  assert.ok(buckets.length > 0, `${label}.holdTimeBuckets should not be empty`);
  let expectedMinSeconds = 0;
  let positions = 0;
  for (const [index, bucket] of buckets.entries()) {
    const bucketLabel = `${label}.holdTimeBuckets[${index}]`;
    assertNonNegativeInteger(bucket.minSeconds, `${bucketLabel}.minSeconds`);
    assertNonNegativeInteger(bucket.positions, `${bucketLabel}.positions`);
    assert.equal(
      bucket.minSeconds,
      expectedMinSeconds,
      `${bucketLabel}.minSeconds should continue the previous bucket`,
    );
    if (index === buckets.length - 1) {
      assert.equal(
        bucket.maxSeconds,
        null,
        `${bucketLabel}.maxSeconds should be open-ended`,
      );
    } else {
      assert.ok(
        bucket.maxSeconds !== null,
        `${bucketLabel}.maxSeconds should be set`,
      );
      assertNonNegativeInteger(bucket.maxSeconds, `${bucketLabel}.maxSeconds`);
      assert.ok(
        bucket.maxSeconds > bucket.minSeconds,
        `${bucketLabel}.maxSeconds should exceed minSeconds`,
      );
      expectedMinSeconds = bucket.maxSeconds;
    }
    positions += bucket.positions;
  }
  assert.equal(
    positions,
    breakdown.positionsCounted,
    `${label}.positionsCounted should be the sum of the buckets`,
  );
}

function assertCloseTradeShape(
  trade: NuanzeSubaccountCloseTrade,
  label: string,
): void {
  assertNonNegativeInteger(trade.tradeId, `${label}.tradeId`);
  assertNonNegativeInteger(trade.productId, `${label}.productId`);
  assertNonEmptyString(trade.ticker, `${label}.ticker`);
  assertBigNumberFinite(trade.realizedPnl, `${label}.realizedPnl`);
  assert.match(trade.matchedAt, ISO_UTC, `${label}.matchedAt`);
}

function assertPct(value: BigNumber, label: string): void {
  assertBigNumberFinite(value, label);
  assert.ok(value.gte(0) && value.lte(100), `${label} should be within 0-100`);
}
