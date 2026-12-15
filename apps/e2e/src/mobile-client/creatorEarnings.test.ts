import {
  MOBILE_CREATOR_CLAIM_STATUSES,
  MOBILE_ERROR_CODES,
  MobileServerFailureError,
} from '@nadohq/mobile-client';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, describe, test } from 'node:test';
import { assertRejectsWithMobileErrorCode } from '../utils/assertRejectsWithMobileErrorCode';
import { getMobileSignedParams } from '../utils/getMobileSignedParams';
import { createTestContext } from '../utils/runWithContext';
import { TEST_TIMEOUTS } from '../utils/testConstants';
import { RunContext } from '../utils/types';

void describe(
  '[mobile-client]: creator earnings',
  { timeout: TEST_TIMEOUTS.DEFAULT },
  () => {
    let ctx: RunContext;

    before(() => {
      ctx = createTestContext();
    });

    void test('reads the signing Identity’s Creator Rate and earnings', async () => {
      const summary = await ctx.mobile.getCreatorEarningsSummary(
        getMobileSignedParams(ctx),
      );

      assert.ok(Number.isInteger(summary.creatorRateBps));
      assert.ok(
        summary.creatorRateBps >= 0 && summary.creatorRateBps <= 10_000,
      );
      assert.ok(['assigned', 'default'].includes(summary.creatorRateSource));
      if (summary.creatorRateSource === 'default') {
        assert.equal(summary.creatorRateLabel, null);
        assert.equal(summary.creatorRateEndsAtMs, null);
      }
      assert.ok(summary.lifetime.isInteger() && summary.lifetime.gte(0));
      assert.ok(summary.claimable.isInteger() && summary.claimable.gte(0));
      assert.ok(summary.claimable.lte(summary.lifetime));
      assert.ok(summary.paid.isInteger() && summary.paid.gte(0));
      assert.ok(summary.paid.lte(summary.lifetime));
      assert.ok(summary.minClaim.isInteger() && summary.minClaim.gte(0));
      if (summary.activeClaim) {
        assert.ok(
          ['processing', 'under_review'].includes(summary.activeClaim.status),
        );
      }
    });

    void test('rejects a malformed claim ID', async () => {
      await assertRejectsWithMobileErrorCode(
        () =>
          ctx.mobile.claimCreatorEarnings({
            ...getMobileSignedParams(ctx),
            claimId: 'not-a-uuid',
          }),
        MOBILE_ERROR_CODES.INVALID_CREATOR_REQUEST,
      );
    });

    // The test wallet's claimable balance and open claim vary by run, so the expected outcome follows the summary.
    void test('claims earnings or rejects as the summary predicts', async () => {
      const signedParams = getMobileSignedParams(ctx);
      const { activeClaim } =
        await ctx.mobile.getCreatorEarningsSummary(signedParams);
      const claimId = randomUUID();
      const claimEarnings = () =>
        ctx.mobile.claimCreatorEarnings({ ...signedParams, claimId });

      if (activeClaim?.status === 'under_review') {
        await assertRejectsWithMobileErrorCode(
          claimEarnings,
          MOBILE_ERROR_CODES.CREATOR_CLAIM_UNDER_REVIEW,
        );
        return;
      }

      try {
        const claim = await claimEarnings();

        assert.equal(claim.claimId, activeClaim?.claimId ?? claimId);
        assert.ok(MOBILE_CREATOR_CLAIM_STATUSES.includes(claim.status));
        assert.ok(claim.amount.isInteger() && claim.amount.gt(0));
        assert.ok(Number.isInteger(claim.requestedAtMs));
      } catch (error) {
        assert.ok(error instanceof MobileServerFailureError, String(error));
        assert.equal(
          error.errorCode,
          MOBILE_ERROR_CODES.CREATOR_CLAIM_BELOW_MINIMUM,
        );
      }
    });
  },
);
