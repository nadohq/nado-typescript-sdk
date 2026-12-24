import { MOBILE_ERROR_CODES, MobileClient } from '@nadohq/mobile-client';
import { Subaccount, subaccountFromHex } from '@nadohq/shared';
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

import { assertRejectsWithMobileErrorCode } from '../utils/assertRejectsWithMobileErrorCode';
import {
  assertArray,
  assertBigNumberFinite,
  assertBoolean,
  assertHexString,
  assertNonNegativeInteger,
} from '../utils/assertions';
import { debugPrint } from '../utils/debugPrint';
import { delay } from '../utils/delay';
import { createTestContext } from '../utils/runWithContext';
import {
  TEST_DELAYS,
  TEST_SUBACCOUNT_NAME,
  TEST_TIMEOUTS,
} from '../utils/testConstants';

void describe(
  '[mobile-client]: tracked trader',
  { timeout: TEST_TIMEOUTS.DEFAULT },
  () => {
    let mobile: MobileClient;

    before(async () => {
      await delay(TEST_DELAYS.LONG);
      mobile = createTestContext().mobile;
    });

    /** The author of a Hyperliquid item in the feed, which is a tracked trader. */
    async function findTrackedTrader(): Promise<Subaccount | undefined> {
      const page = await mobile.getForYouFeed({
        source: 'hyperliquid',
        limit: 20,
      });
      const item = page.items.find((item) => item.kind !== 'tip');
      return item === undefined
        ? undefined
        : subaccountFromHex(item.author.subaccount);
    }

    void test('rejects every read of a subaccount that is not tracked', async () => {
      // A fresh account is never a Tracked Subaccount, so the reads cannot succeed whatever the network holds.
      const subaccount = {
        subaccountOwner: privateKeyToAccount(generatePrivateKey()).address,
        subaccountName: TEST_SUBACCOUNT_NAME,
      };
      await assertRejectsWithMobileErrorCode(
        () => mobile.getTrackedTraderProfile({ subaccount }),
        MOBILE_ERROR_CODES.TRACKED_PROFILE_NOT_FOUND,
        'public_query_tracked_trader_profile',
      );
      await assertRejectsWithMobileErrorCode(
        () => mobile.getTrackedTraderBalanceChart({ subaccount }),
        MOBILE_ERROR_CODES.TRACKED_PROFILE_NOT_FOUND,
        'public_query_tracked_trader_balance_chart',
      );
      await assertRejectsWithMobileErrorCode(
        () => mobile.getTrackedTraderPositions({ subaccount }),
        MOBILE_ERROR_CODES.TRACKED_PROFILE_NOT_FOUND,
        'public_query_tracked_trader_positions',
      );
    });

    void test('reads the profile of a tracked trader', async (context) => {
      const subaccount = await findTrackedTrader();
      if (subaccount === undefined) {
        context.skip('No Hyperliquid item in the feed');
        return;
      }

      const profile = await mobile.getTrackedTraderProfile({ subaccount });
      debugPrint('Tracked trader profile', profile);

      assertHexString(profile.trackedSubaccount, 'profile.trackedSubaccount');
      assertHexString(profile.wallet, 'profile.wallet');
      assertBoolean(profile.verified, 'profile.verified');
      assertBoolean(profile.linked, 'profile.linked');
      assertBoolean(profile.privateMode, 'profile.privateMode');
      assertArray(profile.labels, 'profile.labels');
      for (const [label, amount] of [
        ['perpPnl30d', profile.perpPnl30d],
        ['balance', profile.balance],
        ['cash', profile.cash],
        ['accountRisk', profile.accountRisk],
        ['accountLeverage', profile.accountLeverage],
      ] as const) {
        if (amount !== null) assertBigNumberFinite(amount, `profile.${label}`);
      }
      if (profile.accountAsOfMs !== null)
        assertNonNegativeInteger(
          profile.accountAsOfMs,
          'profile.accountAsOfMs',
        );
    });

    void test('reads the balance chart of a tracked trader', async (context) => {
      const subaccount = await findTrackedTrader();
      if (subaccount === undefined) {
        context.skip('No Hyperliquid item in the feed');
        return;
      }

      const chart = await mobile.getTrackedTraderBalanceChart({ subaccount });
      debugPrint('Tracked trader balance chart', chart);

      for (const period of ['day', 'week', 'month'] as const) {
        const history = chart[period];
        assertArray(history.accountValueHistory, `${period}.accountValue`);
        for (const point of history.accountValueHistory) {
          assertBigNumberFinite(point.timestamp, `${period}.timestamp`);
          assertBigNumberFinite(point.value, `${period}.value`);
        }
      }
    });

    void test('pages through the positions of a tracked trader', async (context) => {
      const subaccount = await findTrackedTrader();
      if (subaccount === undefined) {
        context.skip('No Hyperliquid item in the feed');
        return;
      }

      const first = await mobile.getTrackedTraderPositions({
        subaccount,
        limit: 1,
      });
      debugPrint('Tracked trader positions', first);
      assert.ok(first.positions.length <= 1);
      for (const position of first.positions) {
        assertNonNegativeInteger(position.productId, 'position.productId');
        assertBigNumberFinite(position.amount, 'position.amount');
      }

      const closed = await mobile.getTrackedTraderPositions({
        subaccount,
        open: false,
        orderByCloseId: true,
        limit: 2,
      });
      for (const position of closed.positions) {
        assert.notEqual(position.closeId, '-1');
      }
      if (closed.nextCursor !== null) {
        const next = await mobile.getTrackedTraderPositions({
          subaccount,
          open: false,
          orderByCloseId: true,
          cursor: closed.nextCursor,
          limit: 2,
        });
        const closedIds = new Set(
          closed.positions.map((position) => position.positionId),
        );
        for (const position of next.positions) {
          assert.ok(!closedIds.has(position.positionId));
        }
      }
    });
  },
);
