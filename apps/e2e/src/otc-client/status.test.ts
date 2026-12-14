import { OTC_ERROR_CODES } from '@nadohq/otc-client';
import assert from 'node:assert/strict';
import { before, beforeEach, describe, test } from 'node:test';
import {
  assertBoolean,
  assertNonEmptyString,
  assertNonNegativeInteger,
  assertNullableString,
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
  '[otc-client]: readiness, browser verification and execution status',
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

    void test('getRfqStatus reports the quote and browser verification switches', async () => {
      const status = await ctx.otc.getRfqStatus();
      debugPrint('OTC RFQ status', status);

      assertBoolean(status.public_quotes_enabled, 'public_quotes_enabled');
      assertBoolean(
        status.browser_verification_enabled,
        'browser_verification_enabled',
      );
      assertBoolean(
        status.browser_verification_required,
        'browser_verification_required',
      );
      assertNullableString(status.turnstile_sitekey, 'turnstile_sitekey');
      assert.equal(
        status.turnstile_sitekey !== null,
        status.browser_verification_required,
      );
    });

    void test('getAdmission issues no ticket for a token that was never issued', async () => {
      const { browser_verification_required: isRequired } =
        await ctx.otc.getRfqStatus();

      const result = await ctx.otc.getAdmission({ token: 'e2e-not-a-token' });

      // Only the outcome is ever compared, so a failure prints no more than that: an unexpected
      // success would hold a live ticket. Where no ticket is needed the token is not checked
      assert.equal(result.status, isRequired ? 'rejected' : 'not_required');
      if (result.status === 'rejected') {
        assert.equal(result.error, 'verification_failed');
      }
    });

    void test('getExecutionStatus returns a failure body for an unknown deal', async () => {
      const result = await ctx.otc.getExecutionStatus({
        dealId: `e2e-unknown-${Date.now()}`,
        takerDigest: `0x${'0'.repeat(64)}`,
      });
      debugPrint('OTC unknown deal status', result);

      assert.equal(result.status, 'failure');
      assertNonEmptyString(result.error, 'error');
      assert.equal(result.error_code, OTC_ERROR_CODES.EXECUTION_NOT_FOUND);
      assert.equal(result.recovery_action, 'none');
      // A refusal before any record was read names no deal
      assert.equal(result.deal_id, undefined);
      assert.equal(result.taker_digest, undefined);
    });
  },
);
