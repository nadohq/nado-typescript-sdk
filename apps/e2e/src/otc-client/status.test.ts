import assert from 'node:assert/strict';
import { before, beforeEach, describe, test } from 'node:test';
import {
  assertBoolean,
  assertNonEmptyString,
  assertNonNegativeInteger,
} from '../utils/assertions';
import { debugPrint } from '../utils/debugPrint';
import { delay } from '../utils/delay';
import { createTestContext } from '../utils/runWithContext';
import {
  TEST_DELAYS,
  TEST_OTC_PRICER_ID,
  TEST_TIMEOUTS,
} from '../utils/testConstants';
import { RunContext } from '../utils/types';

void describe(
  '[otc-client]: readiness and execution status',
  { timeout: TEST_TIMEOUTS.DEFAULT },
  () => {
    let ctx: RunContext;

    before(() => {
      ctx = createTestContext();
    });

    beforeEach(async () => {
      await delay(TEST_DELAYS.STANDARD);
    });

    void test('getReady reports route coverage', async () => {
      const result = await ctx.otc.getReady();
      debugPrint('OTC ready', result);

      assertNonNegativeInteger(result.httpStatus, 'httpStatus');
      assertBoolean(result.ready, 'ready');
      assert.equal(result.ready, result.httpStatus === 200);
    });

    void test('getReady accepts an explicit pricer', async () => {
      const result = await ctx.otc.getReady({ pricerId: TEST_OTC_PRICER_ID });
      debugPrint('OTC ready (awr)', result);

      assertBoolean(result.ready, 'ready');
    });

    void test('getMarkets lists declared products, by pricer when given one', async (context) => {
      const all = await ctx.otc.getMarkets();
      debugPrint('OTC markets', all);

      all.markets.forEach((market) => {
        assertNonEmptyString(market.pricer_id, 'pricer_id');
        assert.ok(market.product_ids.every(Number.isInteger));
      });

      const [declared] = all.markets;
      if (!declared) {
        context.skip('No route has declared products.');
        return;
      }
      const one = await ctx.otc.getMarkets({ pricerId: declared.pricer_id });
      debugPrint('OTC markets (one pricer)', one);

      assert.equal(one.markets.length, 1);
      assert.equal(one.markets[0]?.pricer_id, declared.pricer_id);
    });

    void test('getRequiresCloudflareAuth reports whether the front door challenges', async () => {
      const result = await ctx.otc.getRequiresCloudflareAuth();
      debugPrint('OTC requires Cloudflare auth', result);

      assertBoolean(result, 'requiresCloudflareAuth');
    });

    void test('getExecutionStatus returns a failure body for an unknown deal', async () => {
      const result = await ctx.otc.getExecutionStatus({
        dealId: `e2e-unknown-${Date.now()}`,
        takerDigest: `0x${'0'.repeat(64)}`,
      });
      debugPrint('OTC unknown deal status', result);

      assert.equal(result.status, 'failure');
      assertNonEmptyString(result.error, 'error');
      assertNonNegativeInteger(result.error_code, 'error_code');
      assertNonEmptyString(result.recovery_action, 'recovery_action');
    });
  },
);
