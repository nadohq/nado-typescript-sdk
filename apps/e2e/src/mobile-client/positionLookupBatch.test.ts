import {
  INDEXER_CLIENT_ENDPOINTS,
  IndexerClient,
} from '@nadohq/indexer-client';
import {
  GetMobilePositionLookupBatchKey,
  GetMobilePositionLookupParams,
  MOBILE_CLIENT_ENDPOINTS,
  MOBILE_ERROR_CODES,
  MobileClient,
  MobileServerFailureError,
} from '@nadohq/mobile-client';
import { subaccountFromHex, subaccountToHex } from '@nadohq/shared';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { zeroAddress } from 'viem';
import { delay } from '../utils/delay';
import { env } from '../utils/env';
import { TEST_TIMEOUTS } from '../utils/testConstants';

const mobile = new MobileClient({ url: MOBILE_CLIENT_ENDPOINTS[env.chainEnv] });
const indexer = new IndexerClient({
  url: INDEXER_CLIENT_ENDPOINTS[env.chainEnv],
});
const quoteKey: GetMobilePositionLookupBatchKey = {
  subaccount: { subaccountOwner: zeroAddress, subaccountName: 'default' },
  productId: 0,
  marginMode: 'cross',
  direction: 'long',
};

async function findReadablePublicPosition(): Promise<
  { key: GetMobilePositionLookupParams; positionId: string } | undefined
> {
  const { trades } = await mobile.getFeed({ limit: 5 });
  for (const trade of trades) {
    if (trade.productId === 0 || trade.productId % 2 !== 0) {
      continue;
    }
    const subaccount = subaccountFromHex(trade.subaccount);
    const { positions } = await indexer.getPositions({
      subaccount,
      productId: trade.productId,
      isolated: trade.margin.mode === 'isolated',
      limit: 1,
    });
    const position = positions[0];
    if (!position) {
      continue;
    }
    const key: GetMobilePositionLookupParams = {
      subaccount,
      productId: position.productId,
      marginMode: trade.margin.mode,
      direction: position.direction ? 'long' : 'short',
      openId: position.openId,
    };
    try {
      const { positionId } = await mobile.getPositionLookup(key);
      return { key, positionId };
    } catch (error) {
      if (
        error instanceof MobileServerFailureError &&
        error.errorCode === MOBILE_ERROR_CODES.SOCIAL_FEED_CONTENT_UNAVAILABLE
      ) {
        continue;
      }
      throw error;
    }
  }
}

void describe(
  '[mobile-client]: batch position lookup',
  { timeout: TEST_TIMEOUTS.LONG },
  () => {
    for (const keyCount of [0, 21]) {
      void test(`rejects a ${keyCount}-key batch with a typed batch-level error`, async () => {
        await assert.rejects(
          mobile.getPositionLookupBatch({
            keys: Array.from({ length: keyCount }, () => quoteKey),
          }),
          (error: unknown) => {
            assert.ok(error instanceof MobileServerFailureError);
            assert.equal(
              error.errorCode,
              MOBILE_ERROR_CODES.INVALID_SOCIAL_FEED_PARAMS,
            );
            assert.equal(error.httpStatus, 400);
            assert.equal(
              error.requestType,
              'public_query_position_lookup_batch',
            );
            return true;
          },
        );
        if (keyCount === 21) {
          // Leave a fresh rate window for following requests on the shared CI IP.
          await delay(11_000);
        }
      });
    }

    void test('preserves failed keys, duplicates and exact opening strings without rejecting the batch', async () => {
      const pinned = { ...quoteKey, openId: '18446744073709551615' };
      const { results } = await mobile.getPositionLookupBatch({
        keys: [pinned, quoteKey, pinned],
      });
      assert.equal(results.length, 3);
      for (const result of results) {
        assert.ok(result.status === 'failure');
        assert.equal(
          result.errorCode,
          MOBILE_ERROR_CODES.SOCIAL_FEED_CONTENT_UNAVAILABLE,
        );
        assert.equal(result.requestType, 'public_query_position_lookup_batch');
        assert.equal(typeof result.error, 'string');
        assert.ok(!('positionId' in result));
        assert.equal(
          result.key.subaccount,
          subaccountToHex(quoteKey.subaccount),
        );
        assert.equal(result.key.productId, 0);
        assert.equal(result.key.marginMode, 'cross');
        assert.equal(result.key.direction, 'long');
      }
      assert.equal(results[0].key.openId, pinned.openId);
      assert.ok(!('openId' in results[1].key));
      assert.deepEqual(results[2], results[0]);
    });

    void test('returns a readable lifecycle, an individual failure and a duplicate in input order', async (context) => {
      const fixture = await findReadablePublicPosition();
      if (!fixture) {
        context.skip(
          'No retained public lifecycle is available in the current trade feed.',
        );
        return;
      }
      const { key, positionId } = fixture;
      const { results } = await mobile.getPositionLookupBatch({
        viewAs: key.subaccount,
        keys: [
          key,
          { ...key, direction: key.direction === 'long' ? 'short' : 'long' },
          key,
          {
            subaccount: key.subaccount,
            productId: key.productId,
            marginMode: key.marginMode,
            direction: key.direction,
          },
        ],
      });
      assert.equal(results.length, 4);
      const [resolved, missing, duplicate, current] = results;
      assert.ok(resolved.status === 'success');
      assert.equal(resolved.positionId, positionId);
      assert.deepEqual(resolved.key, {
        ...key,
        subaccount: subaccountToHex(key.subaccount),
      });
      assert.ok(missing.status === 'failure');
      assert.equal(
        missing.errorCode,
        MOBILE_ERROR_CODES.SOCIAL_FEED_CONTENT_UNAVAILABLE,
      );
      assert.ok(!('positionId' in missing));
      assert.deepEqual(duplicate, resolved);
      assert.ok(!('openId' in current.key));
      if (current.status === 'success') {
        assert.match(
          current.positionId,
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
        );
      } else {
        assert.ok(
          current.errorCode ===
            MOBILE_ERROR_CODES.SOCIAL_FEED_CONTENT_UNAVAILABLE ||
            current.errorCode ===
              MOBILE_ERROR_CODES.SOCIAL_FEED_DATA_UNAVAILABLE,
        );
      }
    });
  },
);
