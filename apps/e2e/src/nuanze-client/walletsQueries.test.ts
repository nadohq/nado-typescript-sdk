import {
  GetNuanzeWalletSummaryResponse,
  NUANZE_COVERAGES,
  NUANZE_MARKET_VENUES,
  NUANZE_PNL_WINDOWS,
  NUANZE_POSITION_SIDES,
  NuanzeServerFailureError,
  NuanzeWalletPosition,
} from '@nadohq/nuanze-client';
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import {
  assertArrayElements,
  assertBigNumberFinite,
  assertBoolean,
  assertEnumMember,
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
/** The API rounds win rates to 8 decimal places. */
const WIN_RATE_TOLERANCE = 1e-6;

void describe(
  '[nuanze-client]: wallets',
  { timeout: TEST_TIMEOUTS.DEFAULT },
  () => {
    let ctx: RunContext;
    let address: string;

    before(async () => {
      ctx = createTestContext();
      const board = await ctx.nuanze.getLeaderboard({ limit: 10 });
      // Prefer a wallet with recorded fills. Unbounded trades against some
      // leaderboard wallets 500 as INTERNAL_ERROR.
      const fixture =
        board.items.find((item) => item.wins + item.losses > 0) ??
        board.items[0];
      assert.ok(
        fixture,
        'expected at least one leaderboard row to use as a wallet fixture',
      );
      address = fixture.address;
    });

    void test('returns a replica-backed wallet summary', async () => {
      const response = await ctx.nuanze.getWalletSummary({ address });
      debugPrint('Wallet summary', response);

      assert.match(
        response.asOf,
        ISO_UTC,
        'asOf should be a UTC ISO timestamp',
      );
      assert.equal(response.address, address);
      assertEnumMember(response.pnlWindow, NUANZE_PNL_WINDOWS, 'pnlWindow');
      assertEnumMember(response.coverage, NUANZE_COVERAGES, 'coverage');
      assertBigNumberFinite(response.accountPnl, 'accountPnl');
      assertBigNumberFinite(response.windowPnl, 'windowPnl');
      assertNonNegativeInteger(response.subaccountCount, 'subaccountCount');
      assert.ok(
        response.subaccountCount >= 1,
        'subaccountCount should be >= 1',
      );
      assert.match(response.snapshotAt, ISO_UTC, 'snapshotAt');
      assertWindowWinRateShape(response, 'summary');
    });

    void test('returns window win counts next to the lifetime ones', async () => {
      const [week, lifetime] = await Promise.all([
        ctx.nuanze.getWalletSummary({ address, pnlWindow: '7d' }),
        ctx.nuanze.getWalletSummary({ address, pnlWindow: 'all' }),
      ]);
      debugPrint('Wallet summary window win rate', {
        windowWins: week.windowWins,
        windowLosses: week.windowLosses,
        windowWinRate: week.windowWinRate,
      });

      assert.equal(week.pnlWindow, '7d');
      assert.equal(lifetime.pnlWindow, 'all');
      assertWindowWinRateShape(week, '7d');
      assertWindowWinRateShape(lifetime, 'all');

      // Over the whole history the window figures are the lifetime ones.
      assert.equal(lifetime.windowWins, lifetime.wins, 'all.windowWins');
      assert.equal(lifetime.windowLosses, lifetime.losses, 'all.windowLosses');
      assert.equal(
        lifetime.windowWinRate?.toFixed() ?? null,
        lifetime.winRate?.toFixed() ?? null,
        'all.windowWinRate',
      );
    });

    void test('lists wallet position snapshots', async () => {
      const response = await ctx.nuanze.getWalletPositions({ address });
      debugPrint('Wallet positions', response);

      assert.equal(response.address, address);
      assert.equal(response.count, response.positions.length);
      assert.ok(response.count <= 500, 'positions should be capped at 500');
      assertArrayElements(
        response.positions,
        assertWalletPositionShape,
        'positions',
      );
    });

    void test('lists wallet trades newest first', async () => {
      // Bound the scan: unbounded history on some wallets 500s as INTERNAL_ERROR.
      const from = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const response = await ctx.nuanze.getWalletTrades({
        address,
        from,
        limit: 20,
      });
      debugPrint('Wallet trades', response);

      assert.equal(response.address, address);
      assert.match(response.asOf, ISO_UTC, 'asOf');
      for (let i = 1; i < response.trades.length; i++) {
        const prev = response.trades[i - 1];
        const cur = response.trades[i];
        assert.ok(
          prev.matchedAt > cur.matchedAt ||
            (prev.matchedAt === cur.matchedAt && prev.id > cur.id),
          'trades should be ordered by matchedAt then id descending',
        );
      }
    });

    void test('returns wallet account PnL', async () => {
      const response = await ctx.nuanze.getWalletPnl({
        address,
        window: '30d',
      });
      debugPrint('Wallet PnL', response);

      assert.equal(response.address, address);
      assert.equal(response.window, '30d');
      assertEnumMember(response.coverage, NUANZE_COVERAGES, 'coverage');
      assertBigNumberFinite(response.windowPnl, 'windowPnl');
      assert.match(response.windowStart, ISO_UTC, 'windowStart');
      assert.match(response.windowEnd, ISO_UTC, 'windowEnd');
    });

    void test('returns a sampled wallet series', async () => {
      const response = await ctx.nuanze.getWalletPnlSeries({
        address,
        metric: 'pnl',
        window: '30d',
      });
      debugPrint('Wallet PnL series', response);

      assert.equal(response.address, address);
      assert.equal(response.metric, 'pnl');
      assert.ok(
        response.points.length <= 1000,
        'points should be capped at 1000',
      );
      const timestamps = response.points.map((point) => point.timestamp);
      assert.deepEqual(
        timestamps,
        [...timestamps].sort(),
        'points should be ordered by timestamp ascending',
      );
    });

    void test('rejects an invalid address with INVALID_ADDRESS', async () => {
      try {
        await ctx.nuanze.getWalletSummary({ address: 'not-an-address' });
        assert.fail('expected INVALID_ADDRESS for a malformed address');
      } catch (error) {
        assert.ok(
          error instanceof NuanzeServerFailureError,
          'should throw NuanzeServerFailureError',
        );
        assert.equal(error.errorCode, 'INVALID_ADDRESS');
        assert.equal(error.httpStatus, 400);
        assertNonEmptyString(error.requestId, 'error.requestId');
      }
    });
  },
);

/**
 * Window win counts never exceed the lifetime ones, and `windowWinRate` is their ratio, null
 * exactly when the window holds no decided close.
 */
function assertWindowWinRateShape(
  response: GetNuanzeWalletSummaryResponse,
  label: string,
): void {
  assertNonNegativeInteger(response.wins, `${label}.wins`);
  assertNonNegativeInteger(response.losses, `${label}.losses`);
  assertNonNegativeInteger(response.windowWins, `${label}.windowWins`);
  assertNonNegativeInteger(response.windowLosses, `${label}.windowLosses`);
  assert.ok(
    response.windowWins <= response.wins,
    `${label}.windowWins should not exceed wins`,
  );
  assert.ok(
    response.windowLosses <= response.losses,
    `${label}.windowLosses should not exceed losses`,
  );

  const decided = response.windowWins + response.windowLosses;
  if (decided === 0) {
    assert.equal(response.windowWinRate, null, `${label}.windowWinRate`);
    return;
  }
  assert.ok(response.windowWinRate !== null, `${label}.windowWinRate`);
  assertBigNumberFinite(response.windowWinRate, `${label}.windowWinRate`);
  assert.ok(
    response.windowWinRate
      .minus(response.windowWins / decided)
      .abs()
      .lte(WIN_RATE_TOLERANCE),
    `${label}.windowWinRate should be windowWins over the decided closes`,
  );
}

function assertWalletPositionShape(
  position: NuanzeWalletPosition,
  label: string,
): void {
  assertNonEmptyString(position.subaccountName, `${label}.subaccountName`);
  assertNumber(position.productId, `${label}.productId`);
  assertNonEmptyString(position.symbol, `${label}.symbol`);
  assertNonEmptyString(position.ticker, `${label}.ticker`);
  assertEnumMember(position.venue, NUANZE_MARKET_VENUES, `${label}.venue`);
  assertEnumMember(position.side, NUANZE_POSITION_SIDES, `${label}.side`);
  assertBoolean(position.isSpot, `${label}.isSpot`);
  assertBigNumberFinite(position.amount, `${label}.amount`);
  assertBigNumberFinite(position.oraclePrice, `${label}.oraclePrice`);
  assertBigNumberFinite(position.notional, `${label}.notional`);
  assertBigNumberFinite(position.unrealizedPnl, `${label}.unrealizedPnl`);
  assert.match(position.snapshotAt, ISO_UTC, `${label}.snapshotAt`);
}
