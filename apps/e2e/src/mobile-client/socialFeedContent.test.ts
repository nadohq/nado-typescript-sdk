import {
  getMobileNonce,
  isMobileSocialFeedUploadedImage,
  MOBILE_ERROR_CODES,
  MOBILE_FEED_IMAGE_MAX_REQUEST_BYTES,
  MOBILE_SOCIAL_FEED_ACTION_PRICE_BASES,
  MOBILE_SOCIAL_FEED_ACTIONS,
  MOBILE_SOCIAL_FEED_ATTACHMENT_STATUSES,
  MOBILE_SOCIAL_FEED_CHART_DATA_QUALITIES,
  MOBILE_SOCIAL_FEED_FUNDING_BASES,
  MOBILE_SOCIAL_FEED_HISTORY_QUALITIES,
  MOBILE_SOCIAL_FEED_LIQUIDATION_PRICE_QUALITIES,
  MOBILE_SOCIAL_FEED_PNL_BASES,
  MOBILE_SOCIAL_FEED_PNL_MODES,
  MOBILE_SOCIAL_FEED_PNL_QUALITIES,
  MOBILE_SOCIAL_FEED_POSITION_DISPLAY_BASES,
  MOBILE_SOCIAL_FEED_POSITION_STATES,
  MOBILE_SOCIAL_FEED_ROI_BASIS_QUALITIES,
  MOBILE_SOCIAL_FEED_ROI_BASIS_TYPES,
  MobileClient,
  MobileServerFailureError,
  MobileServerFailureResponse,
  MobileSocialFeedItem,
  MobileSocialFeedPositionCard,
  MobileSocialFeedPublishablePosition,
  MobileSocialFeedReadSession,
  MobileSocialFeedRoiBasis,
} from '@nadohq/mobile-client';
import {
  getOrderNonce,
  getOrderVerifyingAddress,
  packOrderAppendix,
  Subaccount,
} from '@nadohq/shared';
import axios from 'axios';
import BigNumber from 'bignumber.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { before, describe, test } from 'node:test';
import { assertRejectsWithMobileErrorCode } from '../utils/assertRejectsWithMobileErrorCode';
import {
  assertBigNumberFinite,
  assertBoolean,
  assertEnumMember,
  assertNonEmptyString,
  assertNonNegativeInteger,
} from '../utils/assertions';
import { cleanupTestState } from '../utils/cleanup';
import { debugPrint } from '../utils/debugPrint';
import { delay } from '../utils/delay';
import { getExpiration } from '../utils/getExpiration';
import { getMobileSignedParams } from '../utils/getMobileSignedParams';
import { createTestContext } from '../utils/runWithContext';
import {
  assertMobileSocialFeedCompactCardTimestamp,
  assertMobileSocialFeedOriginalTimestamps,
} from '../utils/shapeAssertions';
import {
  TEST_DELAYS,
  TEST_PRODUCT_IDS,
  TEST_SUBACCOUNT_NAME,
  TEST_TIMEOUTS,
} from '../utils/testConstants';
import { RunContext } from '../utils/types';

const MOBILE_RATE_LIMIT_WINDOW_MS = 10_000;

void describe(
  '[mobile-client]: social content and position history',
  { timeout: TEST_TIMEOUTS.LONG * 5 },
  () => {
    let ctx: RunContext;
    let mobile: MobileClient;
    let viewAs: Subaccount;

    before(async () => {
      await waitForRateLimitWindow();
      ctx = createTestContext();
      mobile = new MobileClient({ url: ctx.endpoints.mobile });
      viewAs = {
        subaccountOwner: ctx.walletClientAddress,
        subaccountName: TEST_SUBACCOUNT_NAME,
      };
    });

    void test('reads selected-account positions and resolves commands without a wallet', async () => {
      const positions = await mobile.getSelfFeedPositions({ viewAs, limit: 2 });
      debugPrint('Publishable positions', positions);
      assert.ok(positions.positions.length <= 2);
      assertNonNegativeInteger(positions.asOfMs, 'positions.asOfMs');
      for (const candidate of positions.positions) {
        assertPosition(candidate.position);
        assertBoolean(candidate.canPublish, 'candidate.canPublish');
        assertBoolean(
          candidate.canAttachToComment,
          'candidate.canAttachToComment',
        );
        assertBoolean(candidate.canDrawAnalysis, 'candidate.canDrawAnalysis');
      }
      if (positions.nextCursor !== null) {
        const next = await mobile.getSelfFeedPositions({
          viewAs,
          limit: 2,
          cursor: positions.nextCursor,
        });
        assert.ok(Array.isArray(next.positions));
      }
      const resolved = await mobile.resolveFeedPosition({
        viewAs,
        input: '/position',
        productId: TEST_PRODUCT_IDS.PERP_BTC,
      });
      debugPrint('Position command', resolved);
      assertEnumMember(
        resolved.resolution,
        ['resolved', 'choose_position', 'no_open_position'],
        'resolved.resolution',
      );
      for (const candidate of resolved.candidates)
        assertPosition(candidate.position);
      const unknown = await mobile.resolveFeedPosition({
        viewAs,
        input: '/sdkunknownmarket',
      });
      assert.equal(unknown.resolution, 'unknown_market');
      assert.equal(unknown.product, null);
      assert.deepEqual(unknown.candidates, []);
      assert.equal(unknown.reason, 'unknown_market');
    });

    void test('returns typed validation and missing-content errors from the new public reads', async () => {
      await assertRejectsWithMobileErrorCode(
        () => mobile.getSelfFeedPositions({ viewAs, limit: 51 }),
        MOBILE_ERROR_CODES.INVALID_SOCIAL_FEED_PARAMS,
      );
      await assertRejectsWithMobileErrorCode(
        () =>
          mobile.resolveFeedAction({
            viewAs,
            orderDigest:
              '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
          }),
        MOBILE_ERROR_CODES.SOCIAL_FEED_CONTENT_UNAVAILABLE,
      );
      const missingId = randomUUID();
      await assertRejectsWithMobileErrorCode(
        () => mobile.getFeedChartDrawing({ itemId: missingId }),
        MOBILE_ERROR_CODES.SOCIAL_FEED_DRAWING_UNAVAILABLE,
      );
      await assertRejectsWithMobileErrorCode(
        () => mobile.getPositionWatchers({ positionId: missingId }),
        MOBILE_ERROR_CODES.SOCIAL_FEED_CONTENT_UNAVAILABLE,
      );
    });

    void test('rejects invalid new position queries without a wallet', async () => {
      await waitForRateLimitWindow();
      const positionId = randomUUID();
      await assertRejectsWithMobileErrorCode(
        () => mobile.getPositionThoughts({ positionId, limit: 51 }),
        MOBILE_ERROR_CODES.INVALID_SOCIAL_FEED_PARAMS,
      );
      await assertRejectsWithMobileErrorCode(
        () => mobile.getPositionThoughts({ positionId }),
        MOBILE_ERROR_CODES.SOCIAL_FEED_CONTENT_UNAVAILABLE,
      );
      await assertRejectsWithMobileErrorCode(
        () => mobile.getPositionHistoryAll({ positionId }),
        MOBILE_ERROR_CODES.SOCIAL_FEED_CONTENT_UNAVAILABLE,
      );
    });

    void test('reports an unsigned batch without a session and rejects invalid batch sizes', async () => {
      const missingId = randomUUID();
      assert.deepEqual(
        await mobile.recordFeedViews({
          itemIds: [missingId, missingId, randomUUID()],
        }),
        { status: 'success' },
      );
      assert.deepEqual(
        await mobile.recordFeedViews({
          itemIds: Array.from({ length: 50 }, () => randomUUID()),
        }),
        { status: 'success' },
      );
      for (const itemIds of [
        [],
        Array.from({ length: 51 }, () => missingId),
        ['invalid-uuid'],
      ]) {
        await assertRejectsWithMobileErrorCode(
          () => mobile.recordFeedViews({ itemIds }),
          MOBILE_ERROR_CODES.INVALID_SOCIAL_FEED_PARAMS,
        );
      }
    });

    void test('reads comment threads, anchors, pagination, and drawings using an existing item session', async (context) => {
      await waitForRateLimitWindow();
      const page = await mobile.getForYouFeed({ viewAs, limit: 20 });
      const item = page.items.find(
        (candidate) =>
          candidate.kind === 'post' || candidate.kind === 'trade_card',
      );
      if (!item) {
        context.skip(
          'No published post or trade card is available for thread navigation.',
        );
        return;
      }
      const rootItemId = item.id;
      const detail = await mobile.getFeedItem({ itemId: rootItemId, viewAs });
      assert.equal(detail.item.id, rootItemId);
      assertMobileSocialFeedOriginalTimestamps(detail.item, 'detail.item');
      const rootCreatedAtMs = detail.item.createdAtMs;
      const session = getSessionParams(detail.readSession);
      const comments = await mobile.getFeedComments({
        rootItemId,
        ...session,
        limit: 1,
      });
      debugPrint('Comment page', {
        comments: comments.comments,
        totalCount: comments.totalCount,
        anchorReplyId: comments.anchorReplyId,
        anchorTipItemId: comments.anchorTipItemId,
      });
      assert.equal(comments.readSession.sessionId, session.sessionId);
      assert.equal(comments.readSession.viewerToken, session.viewerToken);
      assert.equal(comments.anchorReplyId, null);
      assert.equal(comments.anchorTipItemId, null);
      assertNonNegativeInteger(comments.totalCount, 'comments.totalCount');
      assertNonNegativeInteger(
        comments.topLevelCount,
        'comments.topLevelCount',
      );
      assert.ok(comments.comments.length <= 1);
      assert.ok(comments.totalCount >= comments.topLevelCount);
      for (const comment of comments.comments) {
        assertMobileSocialFeedOriginalTimestamps(comment, 'comment');
        assert.ok(comment.kind === 'reply' || comment.kind === 'tip');
        if (comment.kind === 'reply') {
          assert.equal(comment.original.createdAtMs, rootCreatedAtMs);
          assert.equal(comment.rootItemId, rootItemId);
          assert.equal(comment.replyToItemId, undefined);
          assert.equal(comment.replyToAuthor, null);
          assertEnumMember(
            comment.attachmentStatus,
            MOBILE_SOCIAL_FEED_ATTACHMENT_STATUSES,
            'comment.attachmentStatus',
          );
        }
        assert.ok(Array.isArray(comment.replies));
        const ancestors = new Set([comment.id]);
        for (const descendant of comment.replies) {
          assertMobileSocialFeedOriginalTimestamps(descendant, 'descendant');
          assert.equal(
            descendant.original.createdAtMs,
            comment.kind === 'tip' ? comment.createdAtMs : rootCreatedAtMs,
          );
          assert.equal(descendant.kind, 'reply');
          assert.equal(
            descendant.rootItemId,
            comment.kind === 'tip' ? comment.id : rootItemId,
          );
          if (
            comment.kind === 'reply' ||
            descendant.replyToItemId !== undefined
          ) {
            assert.ok(
              descendant.replyToItemId &&
                ancestors.has(descendant.replyToItemId),
            );
          }
          assert.ok(!Object.hasOwn(descendant, 'replies'));
          ancestors.add(descendant.id);
        }
      }
      if (comments.nextCursor !== null) {
        const next = await mobile.getFeedComments({
          rootItemId,
          ...session,
          limit: 1,
          cursor: comments.nextCursor,
        });
        assert.equal(next.readSession.sessionId, session.sessionId);
      }
      const firstGroup = comments.comments[0];
      if (firstGroup) {
        const anchor =
          firstGroup.kind === 'tip'
            ? { anchorTipItemId: firstGroup.id }
            : { anchorReplyId: firstGroup.id };
        const anchored = await mobile.getFeedComments({
          rootItemId,
          ...session,
          ...anchor,
          limit: 1,
        });
        assert.equal(
          anchored.anchorReplyId,
          firstGroup.kind === 'reply' ? firstGroup.id : null,
        );
        assert.equal(
          anchored.anchorTipItemId,
          firstGroup.kind === 'tip' ? firstGroup.id : null,
        );
        assert.ok(
          anchored.comments.some((comment) => comment.id === firstGroup.id),
        );
        if (anchored.previousCursor !== null) {
          const previous = await mobile.getFeedComments({
            rootItemId,
            ...session,
            cursor: anchored.previousCursor,
            limit: 1,
          });
          assert.equal(previous.readSession.sessionId, session.sessionId);
        }
      }
      const drawing = await mobile.getFeedChartDrawing({
        itemId: rootItemId,
        ...session,
      });
      assert.equal(drawing.itemId, rootItemId);
      assertNonEmptyString(drawing.itemVersion, 'drawing.itemVersion');
      if (drawing.drawing !== null)
        assert.ok(Object.hasOwn(drawing.drawing, 'data'));
      const updates = await mobile.getFeedUpdates({
        ...session,
        visibleItemIds: comments.comments
          .flatMap((group) => [
            group.id,
            ...group.replies.map((reply) => reply.id),
          ])
          .slice(0, 50),
        visiblePositionIds: [],
        viewportRevision: 0,
        requestSeq: 1,
      });
      assert.equal(updates.newItemsCount, 0);
      for (const patch of updates.itemPatches) {
        if (patch.original != null) {
          assertMobileSocialFeedCompactCardTimestamp(
            patch.original,
            'patch.original',
          );
          if (patch.original.id === rootItemId) {
            assert.equal(patch.original.createdAtMs, rootCreatedAtMs);
          }
        }
      }
    });

    void test('navigates full history, chart, updates, and per-page watcher leases', async (context) => {
      await waitForRateLimitWindow();
      const page = await mobile.getForYouFeed({ viewAs, limit: 20 });
      for (const item of page.items) {
        if (item.kind === 'post' || item.kind === 'trade_card') {
          assertNoRoi(item.position);
          for (const comment of item.commentPreview.items) {
            if (comment.attachedPosition) {
              assertNoRoi(comment.attachedPosition);
            }
          }
        } else if (item.kind === 'reply' && item.attachedPosition) {
          assertNoRoi(item.attachedPosition);
        }
      }
      const item = page.items.find(
        (candidate) => getPositionId(candidate) !== undefined,
      );
      const positionId = item && getPositionId(item);
      if (!positionId) {
        context.skip(
          'No readable position is available in the published feed.',
        );
        return;
      }
      const history = await mobile.getPositionHistory({
        positionId,
        viewAs,
        limit: 2,
      });
      const session = getSessionParams(history.readSession);
      assertRoi(history.position.roiBasis);
      debugPrint('Position history', {
        position: history.position,
        summary: history.summary,
        timeline: history.timeline,
        tradingContext: history.tradingContext,
      });
      assert.equal(history.readSession.mode, 'position');
      assert.ok(
        history.owner,
        'Updated history contract must include the owner',
      );
      assertNonEmptyString(
        history.owner.subaccount,
        'history.owner.subaccount',
      );
      const recent = await mobile.getPositionHistoryAll({ positionId, viewAs });
      assertNoRoi(recent.position);
      for (const result of [history, recent]) {
        assertEnumMember(
          result.historyQuality,
          MOBILE_SOCIAL_FEED_HISTORY_QUALITIES,
          'historyQuality',
        );
        assertEnumMember(
          result.position.fundingBasis,
          MOBILE_SOCIAL_FEED_FUNDING_BASES,
          'fundingBasis',
        );
        assertEnumMember(
          result.position.fundingQuality,
          MOBILE_SOCIAL_FEED_PNL_QUALITIES,
          'fundingQuality',
        );
        assertEnumMember(
          result.position.liquidationPriceQuality,
          MOBILE_SOCIAL_FEED_LIQUIDATION_PRICE_QUALITIES,
          'liquidationPriceQuality',
        );
        if (result.position.fundingPnl !== null) {
          assertBigNumberFinite(result.position.fundingPnl, 'fundingPnl');
        }
      }
      assert.ok(
        recent.owner,
        'Updated recent-actions contract must include the owner',
      );
      assert.equal(recent.owner.subaccount, history.owner.subaccount);
      assert.equal(recent.readSession.mode, 'position');
      assert.equal(recent.nextCursor, null);
      assert.ok(recent.timeline.length <= 500);
      assert.equal(recent.summary.actionCount, recent.timeline.length);
      assert.equal(recent.summary.takeCount, 0);
      for (const entry of recent.timeline) {
        assert.equal(entry.kind, 'action');
        assert.equal(entry.relatedTake, null);
      }
      const thoughts = await mobile.getPositionThoughts({
        positionId,
        viewAs,
        limit: 2,
      });
      assert.equal(thoughts.readSession.mode, 'position');
      assert.ok(thoughts.items.length <= 2);
      for (const thought of thoughts.items) {
        assertMobileSocialFeedOriginalTimestamps(thought, 'thought');
        assert.ok(thought.kind === 'post' || thought.kind === 'trade_card');
        assert.equal(thought.position.positionId, positionId);
        assert.match(thought.text, /[^\p{White_Space}]/u);
        assert.equal(thought.hasAnalysis, true);
        assert.ok(thought.drawing !== null);
        assert.ok(Object.hasOwn(thought.drawing, 'data'));
      }
      if (thoughts.nextCursor !== null) {
        const next = await mobile.getPositionThoughts({
          positionId,
          limit: 2,
          ...getSessionParams(thoughts.readSession),
          cursor: thoughts.nextCursor,
        });
        assert.equal(
          next.readSession.sessionId,
          thoughts.readSession.sessionId,
        );
        assert.equal(
          next.readSession.viewerToken,
          thoughts.readSession.viewerToken,
        );
      }
      await assertRejectsWithMobileErrorCode(
        () => mobile.getPositionThoughts({ positionId, limit: 2, ...session }),
        MOBILE_ERROR_CODES.SOCIAL_FEED_SESSION_MISMATCH,
      );
      assertPosition(history.position);
      assertNonNegativeInteger(
        history.summary.actionCount,
        'summary.actionCount',
      );
      assertNonNegativeInteger(history.summary.takeCount, 'summary.takeCount');
      for (const entry of history.timeline) {
        const take = entry.kind === 'take' ? entry.item : entry.relatedTake;
        if (take) {
          assertRoi(take.position.roiBasis);
          for (const comment of take.commentPreview.items) {
            if (comment.attachedPosition) {
              assertRoi(comment.attachedPosition.roiBasis);
            }
          }
        }
        if (entry.kind === 'action') {
          assertEnumMember(
            entry.action.action,
            MOBILE_SOCIAL_FEED_ACTIONS,
            'action.action',
          );
          assertBigNumberFinite(
            entry.action.executedQuantity,
            'action.executedQuantity',
          );
          if (entry.action.averagePrice !== null)
            assertBigNumberFinite(
              entry.action.averagePrice,
              'action.averagePrice',
            );
        } else {
          assertEnumMember(
            entry.item.kind,
            ['post', 'trade_card'],
            'entry.item.kind',
          );
        }
      }
      if (history.nextCursor !== null) {
        const next = await mobile.getPositionHistory({
          positionId,
          ...session,
          cursor: history.nextCursor,
          limit: 2,
        });
        assert.equal(next.readSession.sessionId, session.sessionId);
      }
      const toMs = Date.now();
      const range = { fromMs: toMs - 24 * 60 * 60 * 1000, toMs };
      const chart = await mobile.getPositionChart({
        positionId,
        ...session,
        interval: '1h',
        range,
        limit: 2,
      });
      debugPrint('Position chart', chart);
      assertEnumMember(
        chart.dataQuality,
        MOBILE_SOCIAL_FEED_CHART_DATA_QUALITIES,
        'chart.dataQuality',
      );
      for (const marker of chart.actionMarkers) {
        assertEnumMember(
          marker.action,
          MOBILE_SOCIAL_FEED_ACTIONS,
          'marker.action',
        );
        assertEnumMember(
          marker.priceBasis,
          MOBILE_SOCIAL_FEED_ACTION_PRICE_BASES,
          'marker.priceBasis',
        );
      }
      for (const candle of chart.candles) {
        assertBigNumberFinite(candle.open, 'candle.open');
        assertBigNumberFinite(candle.volume, 'candle.volume');
        assert.ok(candle.volume.isInteger());
      }
      if (chart.nextBeforeMs !== null) {
        const next = await mobile.getPositionChart({
          positionId,
          ...session,
          interval: '1h',
          range,
          limit: 2,
          beforeMs: chart.nextBeforeMs,
        });
        for (const candle of next.candles)
          assert.ok(candle.timestampMs < chart.nextBeforeMs);
      }
      const viewSessionId = randomUUID();
      try {
        const presence = await mobile.setPositionPresence({
          positionId,
          ...session,
          viewSessionId,
          state: 'watching',
          watcherSubaccount: viewAs,
        });
        assert.ok(presence.watcherCount >= 1);
        assert.ok(presence.heartbeatIntervalSeconds > 0);
        assert.ok(presence.expiresInSeconds > 0);
        const preserved = await mobile.setPositionPresence({
          positionId,
          ...session,
          viewSessionId,
          state: 'heartbeat',
        });
        assert.ok(preserved.watcherCount >= 1);
        const anonymous = await mobile.setPositionPresence({
          positionId,
          ...session,
          viewSessionId,
          state: 'heartbeat',
          watcherSubaccount: null,
        });
        assert.ok(anonymous.watcherCount >= 1);
        const watchers = await mobile.getPositionWatchers({
          positionId,
          viewAs,
        });
        debugPrint('Position watchers', watchers);
        assert.ok(watchers.watcherCount >= 1);
        assertNonNegativeInteger(watchers.asOfMs, 'watchers.asOfMs');
        for (const result of [page, history, recent]) {
          const updates = await mobile.getFeedUpdates({
            ...getSessionParams(result.readSession),
            visibleItemIds: result === page && item ? [item.id] : [],
            visiblePositionIds: [positionId],
            viewportRevision: 0,
            requestSeq: 1,
          });
          const patch = updates.positionPatches.find(
            (candidate) => candidate.positionId === positionId,
          );
          assert.ok(patch, 'Reset must include the visible position');
          assertRoi(patch.roiBasis);
          if (result !== page) {
            assert.equal(updates.newItemsCount, 0);
            assert.ok(patch.currentPosition);
            assertEnumMember(
              patch.currentPosition.fundingBasis,
              MOBILE_SOCIAL_FEED_FUNDING_BASES,
              'currentPosition.fundingBasis',
            );
          }
          for (const itemPatch of updates.itemPatches) {
            if (itemPatch.attachedPosition) {
              assertRoi(itemPatch.attachedPosition.roiBasis);
            }
          }
        }
      } finally {
        await mobile.setPositionPresence({
          positionId,
          ...session,
          viewSessionId,
          state: 'left',
        });
      }
    });

    void test('uploads ready images for posts and comments', async () => {
      await waitForRateLimitWindow();
      const fileBytes = new Uint8Array(
        await readFile(new URL('./fixtures/avatar.jpg', import.meta.url)),
      );
      const signed = getMobileSignedParams(ctx);
      for (const upload of [
        ctx.mobile.createFeedPostImageUpload.bind(ctx.mobile),
        ctx.mobile.createFeedCommentImageUpload.bind(ctx.mobile),
      ]) {
        const image = await upload({
          ...signed,
          fileBytes,
        });
        assertNonEmptyString(image.imageId, 'image.imageId');
        assert.equal(image.contentType, 'image/jpeg');
        // The service re-encodes pixels to drop uploaded metadata, so the stored size differs from the upload
        assert.ok(image.byteSize > 0);
        assert.ok(image.width > 0 && image.height > 0);
        assert.ok(image.thumbnail.width > 0 && image.thumbnail.height > 0);
        assert.ok(
          Math.max(image.thumbnail.width, image.thumbnail.height) <= 512,
        );
        assertNonEmptyString(image.url, 'image.url');
        assertNonEmptyString(image.thumbnail.url, 'image.thumbnail.url');
      }
    });

    void test('rejects oversized image upload requests locally', async () => {
      const signed = getMobileSignedParams(ctx);
      for (const upload of [
        ctx.mobile.createFeedPostImageUpload.bind(ctx.mobile),
        ctx.mobile.createFeedCommentImageUpload.bind(ctx.mobile),
      ]) {
        await assert.rejects(
          () =>
            upload({
              ...signed,
              fileBytes: new Uint8Array(MOBILE_FEED_IMAGE_MAX_REQUEST_BYTES),
            }),
          RangeError,
        );
      }
    });

    void test('prepares authenticated image requests for native image components', async () => {
      const page = await mobile.getForYouFeed({ viewAs, limit: 1 });
      const session = getSessionParams(page.readSession);
      for (const resource of ['images', 'comment-images']) {
        const request = mobile.getFeedImageRequest({
          ...session,
          path: `/v1/mobile/feed/${resource}/${randomUUID()}/standard`,
        });
        assert.deepEqual(request.headers, {
          'x-feed-session-id': session.sessionId,
          'x-feed-viewer-token': session.viewerToken,
        });
        const response = await axios.get<MobileServerFailureResponse>(
          request.url,
          {
            headers: request.headers,
            validateStatus: () => true,
          },
        );
        assert.equal(response.status, 404);
        assert.equal(
          response.data.error_code,
          MOBILE_ERROR_CODES.SOCIAL_FEED_CONTENT_UNAVAILABLE,
        );
        assert.equal(
          response.data.request_type,
          resource === 'images' ? 'feed_image' : 'feed_comment_image',
        );
      }
    });

    void test('rejects invalid image uploads and preserves protected image errors', async () => {
      const signed = getMobileSignedParams(ctx);
      for (const upload of [
        ctx.mobile.createFeedPostImageUpload.bind(ctx.mobile),
        ctx.mobile.createFeedCommentImageUpload.bind(ctx.mobile),
      ]) {
        await assertRejectsWithMobileErrorCode(
          () => upload({ ...signed, fileBytes: new Uint8Array([1, 2, 3]) }),
          MOBILE_ERROR_CODES.INVALID_SOCIAL_FEED_IMAGE,
        );
      }
      const page = await mobile.getForYouFeed({ viewAs, limit: 1 });
      await assert.rejects(
        () =>
          mobile.getFeedImageBytes({
            ...getSessionParams(page.readSession),
            path: `/v1/mobile/feed/images/${randomUUID()}/standard`,
          }),
        (error: unknown) => {
          assert.ok(error instanceof MobileServerFailureError);
          assert.equal(
            error.errorCode,
            MOBILE_ERROR_CODES.SOCIAL_FEED_CONTENT_UNAVAILABLE,
          );
          assert.equal(error.httpStatus, 404);
          assert.equal(error.requestType, 'feed_image');
          return true;
        },
      );
    });

    void test('publishes images idempotently, reads originals and thumbnails, updates drawings, comments, likes, and records exposures', async (context) => {
      context.after(async () => {
        await cleanupTestState(
          { engine: ctx.engine, trigger: ctx.trigger },
          {
            subaccountOwner: ctx.walletClientAddress,
            subaccountName: TEST_SUBACCOUNT_NAME,
            endpointAddr: ctx.endpointAddr,
            chainId: ctx.chainId,
          },
        );
      });
      await waitForRateLimitWindow();
      const candidate = await openPublishablePosition(ctx, mobile, viewAs);
      await waitForRateLimitWindow();
      const signed = getMobileSignedParams(ctx);
      const fileBytes = new Uint8Array(
        await readFile(new URL('./fixtures/avatar.jpg', import.meta.url)),
      );
      const postImage = await ctx.mobile.createFeedPostImageUpload({
        ...signed,
        fileBytes,
      });
      assert.equal(postImage.contentType, 'image/jpeg');
      assert.ok(postImage.byteSize > 0);
      const params = {
        ...signed,
        clientRequestId: randomUUID(),
        positionId: candidate.position.positionId,
        text: 'SDK integration verification',
        mentions: [],
        imageIds: [postImage.imageId],
        imageUrls: [
          'https://static.klipy.com/ii/925f17378dd1893b674a723c07535afe/d0/dc/dSJt0R1p.gif',
          'https://static.klipy.com/ii/c3a19a0b747a76e98651f2b9a3cca5ff/a8/6a/QmXfWRrn.gif',
        ],
        externalImageDimensions: [{ width: 480, height: 470 }, null],
      };
      const postExternalImages = [
        {
          url: 'https://static.klipy.com/ii/925f17378dd1893b674a723c07535afe/d0/dc/dSJt0R1p.gif',
          width: 480,
          height: 470,
        },
        {
          url: 'https://static.klipy.com/ii/c3a19a0b747a76e98651f2b9a3cca5ff/a8/6a/QmXfWRrn.gif',
        },
      ];
      const post = await ctx.mobile.createFeedPost(params);
      assert.ok(post.kind === 'post');
      assert.deepEqual(post.images.slice(1), postExternalImages);
      assert.deepEqual(
        post.images
          .filter(isMobileSocialFeedUploadedImage)
          .map((image) => image.imageId),
        params.imageIds,
      );
      const retriedPost = await ctx.mobile.createFeedPost(params);
      assert.equal(retriedPost.id, post.id);
      assert.ok(retriedPost.kind === 'post');
      assert.deepEqual(retriedPost.images, post.images);
      await assertRejectsWithMobileErrorCode(
        () =>
          ctx.mobile.createFeedPost({
            ...params,
            text: 'Different retry content',
          }),
        MOBILE_ERROR_CODES.SOCIAL_FEED_REQUEST_CONFLICT,
      );
      for (const externalImageDimensions of [
        [{ width: 481, height: 470 }, null],
        undefined,
      ]) {
        await assertRejectsWithMobileErrorCode(
          () =>
            ctx.mobile.createFeedPost({ ...params, externalImageDimensions }),
          MOBILE_ERROR_CODES.SOCIAL_FEED_REQUEST_CONFLICT,
        );
      }
      await waitForRateLimitWindow();
      const drawingParams = {
        ...signed,
        itemId: post.id,
        dataJson: 'false',
        nonce: getMobileNonce(),
      };
      const created = await ctx.mobile.createFeedChartDrawing(drawingParams);
      assert.equal(created.drawing.data, false);
      assert.deepEqual(
        await ctx.mobile.createFeedChartDrawing(drawingParams),
        created,
      );
      const updated = await ctx.mobile.updateFeedChartDrawing({
        ...signed,
        itemId: post.id,
        dataJson: '0',
      });
      assert.equal(updated.drawing.data, 0);
      const thoughts = await mobile.getPositionThoughts({
        positionId: params.positionId,
        viewAs,
      });
      const savedThought = thoughts.items.find((item) => item.id === post.id);
      assert.ok(savedThought);
      assert.deepEqual(savedThought.images.slice(1), postExternalImages);
      assert.equal(savedThought.drawing.data, 0);
      assert.equal(
        savedThought.drawing.createdAtMs,
        created.drawing.createdAtMs,
      );
      assert.equal(
        (await mobile.getFeedChartDrawing({ itemId: post.id, viewAs })).drawing
          ?.data,
        0,
      );
      const commentImage = await ctx.mobile.createFeedCommentImageUpload({
        ...signed,
        fileBytes,
      });
      const commentParams = {
        ...signed,
        clientRequestId: randomUUID(),
        rootItemId: post.id,
        text: 'SDK comment verification',
        mentions: [],
        imageIds: [commentImage.imageId],
        imageUrls: [
          'https://static.klipy.com/ii/35ccce3d852f7995dd2da910f2abd795/d3/7c/RmfRyhDq.webp',
          'https://static.klipy.com/ii/c3a19a0b747a76e98651f2b9a3cca5ff/f1/31/x9qnwc1d.gif',
        ],
        externalImageDimensions: [{ width: 220, height: 194 }, null],
      };
      const commentExternalImages = [
        {
          url: 'https://static.klipy.com/ii/35ccce3d852f7995dd2da910f2abd795/d3/7c/RmfRyhDq.webp',
          width: 220,
          height: 194,
        },
        {
          url: 'https://static.klipy.com/ii/c3a19a0b747a76e98651f2b9a3cca5ff/f1/31/x9qnwc1d.gif',
        },
      ];
      const comment = await ctx.mobile.createFeedComment(commentParams);
      assertMobileSocialFeedOriginalTimestamps(
        comment.comment,
        'comment.comment',
      );
      assert.equal(comment.comment.original.id, post.id);
      assert.equal(comment.comment.original.createdAtMs, post.createdAtMs);
      assert.equal(comment.comment.rootItemId, post.id);
      assert.deepEqual(comment.comment.images.slice(1), commentExternalImages);
      assert.deepEqual(
        comment.comment.images
          .filter(isMobileSocialFeedUploadedImage)
          .map((image) => image.imageId),
        commentParams.imageIds,
      );
      const retriedComment = await ctx.mobile.createFeedComment(commentParams);
      assert.equal(retriedComment.comment.id, comment.comment.id);
      assert.deepEqual(retriedComment.comment.images, comment.comment.images);
      for (const externalImageDimensions of [
        [{ width: 220, height: 195 }, null],
        undefined,
      ]) {
        await assertRejectsWithMobileErrorCode(
          () =>
            ctx.mobile.createFeedComment({
              ...commentParams,
              externalImageDimensions,
            }),
          MOBILE_ERROR_CODES.SOCIAL_FEED_REQUEST_CONFLICT,
        );
      }
      await waitForRateLimitWindow();
      const liked = await ctx.mobile.setFeedLike({
        ...signed,
        itemId: post.id,
        isLiked: true,
      });
      assert.equal(liked.isLiked, true);
      const retriedLike = await ctx.mobile.setFeedLike({
        ...signed,
        itemId: post.id,
        isLiked: true,
      });
      assert.deepEqual(retriedLike, liked);
      const unliked = await ctx.mobile.setFeedLike({
        ...signed,
        itemId: post.id,
        isLiked: false,
      });
      assert.equal(unliked.isLiked, false);
      await waitForRateLimitWindow();
      const detail = await mobile.getFeedItem({
        itemId: post.id,
        viewAs,
      });
      const session = getSessionParams(detail.readSession);
      assert.ok(detail.item.kind === 'post');
      assert.deepEqual(detail.item.images.slice(1), postExternalImages);
      const previewComment = detail.item.commentPreview.items.find(
        (item) => item.id === comment.comment.id,
      );
      assert.ok(previewComment);
      assertMobileSocialFeedOriginalTimestamps(detail.item, 'detail.item');
      assert.deepEqual(previewComment.images.slice(1), commentExternalImages);
      assert.ok(isMobileSocialFeedUploadedImage(detail.item.images[0]));
      const imageRequest = mobile.getFeedImageRequest({
        ...session,
        path: detail.item.images[0].url,
      });
      const imageResponse = await axios.get<ArrayBuffer>(imageRequest.url, {
        headers: imageRequest.headers,
        responseType: 'arraybuffer',
      });
      const standardBytes = new Uint8Array(imageResponse.data);
      assert.equal(standardBytes.byteLength, postImage.byteSize);
      assert.deepEqual(
        detail.item.images
          .filter(isMobileSocialFeedUploadedImage)
          .map((image) => image.imageId),
        params.imageIds,
      );
      assert.deepEqual(
        await mobile.getFeedImageBytes({
          ...session,
          path: detail.item.images[0].url,
        }),
        standardBytes,
      );
      assert.ok(
        (
          await mobile.getFeedImageBytes({
            ...session,
            path: detail.item.images[0].thumbnail.url,
          })
        ).byteLength > 0,
      );
      const commentDetail = await mobile.getFeedItem({
        itemId: comment.comment.id,
        viewAs,
      });
      assert.ok(commentDetail.item.kind === 'reply');
      assertMobileSocialFeedOriginalTimestamps(
        commentDetail.item,
        'commentDetail.item',
      );
      assert.equal(commentDetail.item.original.createdAtMs, post.createdAtMs);
      assert.deepEqual(
        commentDetail.item.images.slice(1),
        commentExternalImages,
      );
      assert.ok(isMobileSocialFeedUploadedImage(commentDetail.item.images[0]));
      const commentSession = getSessionParams(commentDetail.readSession);
      assert.equal(
        (
          await mobile.getFeedImageBytes({
            ...commentSession,
            path: commentDetail.item.images[0].url,
          })
        ).byteLength,
        commentImage.byteSize,
      );
      assert.ok(
        (
          await mobile.getFeedImageBytes({
            ...commentSession,
            path: commentDetail.item.images[0].thumbnail.url,
          })
        ).byteLength > 0,
      );
      const child = await ctx.mobile.createFeedComment({
        ...signed,
        clientRequestId: randomUUID(),
        rootItemId: post.id,
        replyToItemId: comment.comment.id,
        text: 'SDK child reply',
        mentions: [],
        imageUrls: [
          'https://static.klipy.com/ii/c44064a00e4b7451969381d90dea1769/d3/84/VxmTVl9w.webp',
        ],
        externalImageDimensions: [{ width: 220, height: 220 }],
      });
      const grandchild = await ctx.mobile.createFeedComment({
        ...signed,
        clientRequestId: randomUUID(),
        rootItemId: post.id,
        replyToItemId: child.comment.id,
        text: 'SDK grandchild reply',
        mentions: [],
      });
      for (const reply of [child.comment, grandchild.comment]) {
        assertMobileSocialFeedOriginalTimestamps(reply, 'created reply');
        assert.equal(reply.original.id, post.id);
        assert.equal(reply.original.createdAtMs, post.createdAtMs);
      }
      // The item preview predates these replies; open a new thread snapshot.
      const grouped = await mobile.getFeedComments({
        rootItemId: post.id,
        viewAs,
        viewerToken: session.viewerToken,
        limit: 1,
        anchorReplyId: grandchild.comment.id,
      });
      const threadSession = getSessionParams(grouped.readSession);
      assert.notEqual(threadSession.sessionId, session.sessionId);
      assert.equal(grouped.anchorReplyId, grandchild.comment.id);
      assert.equal(grouped.comments.length, 1);
      assert.ok(grouped.comments[0].kind === 'reply');
      for (const reply of [
        grouped.comments[0],
        ...grouped.comments[0].replies,
      ]) {
        assertMobileSocialFeedOriginalTimestamps(reply, 'thread reply');
        assert.equal(reply.original.id, post.id);
        assert.equal(reply.original.createdAtMs, post.createdAtMs);
      }
      assert.equal(grouped.comments[0].id, comment.comment.id);
      assert.deepEqual(
        grouped.comments[0].images.slice(1),
        commentExternalImages,
      );
      assert.deepEqual(grouped.comments[0].replies[0].images, [
        {
          url: 'https://static.klipy.com/ii/c44064a00e4b7451969381d90dea1769/d3/84/VxmTVl9w.webp',
          width: 220,
          height: 220,
        },
      ]);
      assert.deepEqual(
        grouped.comments[0].replies.map((reply) => reply.id),
        [child.comment.id, grandchild.comment.id],
      );
      assert.deepEqual(
        grouped.comments[0].replies.map((reply) => reply.replyToItemId),
        [comment.comment.id, child.comment.id],
      );
      assert.ok(grouped.topLevelCount >= 1);
      assert.ok(grouped.totalCount >= 3);

      const reportedIds = [
        post.id,
        comment.comment.id,
        child.comment.id,
        child.comment.id,
        grandchild.comment.id,
      ];
      const initialPostViews = detail.item.interaction.viewCount;
      for (let increment = 1; increment <= 2; increment++) {
        const recorded = await mobile.recordFeedViews({ itemIds: reportedIds });
        assert.deepEqual(recorded, { status: 'success' });
        const refreshedPost = await mobile.getFeedItem({
          itemId: post.id,
          ...session,
        });
        assert.ok(refreshedPost.item.kind === 'post');
        assert.ok(
          refreshedPost.item.interaction.viewCount >=
            initialPostViews + increment,
        );
        const refreshedGroup = await mobile.getFeedComments({
          rootItemId: post.id,
          ...threadSession,
          viewAs,
          limit: 1,
          anchorReplyId: grandchild.comment.id,
        });
        for (const reply of [
          refreshedGroup.comments[0],
          ...refreshedGroup.comments[0].replies,
        ]) {
          assert.ok(reply.interaction.viewCount >= increment);
        }
      }
      debugPrint('Published content verification', {
        postId: post.id,
        commentId: comment.comment.id,
        rootCommentCount: comment.rootCommentCount,
      });
    });
  },
);

async function openPublishablePosition(
  context: RunContext,
  mobile: MobileClient,
  viewAs: Subaccount,
): Promise<MobileSocialFeedPublishablePosition> {
  const productId = TEST_PRODUCT_IDS.PERP_BTC;
  const existing = await mobile.getSelfFeedPositions({
    viewAs,
    productId,
    limit: 50,
  });
  const existingIds = new Set(
    existing.positions.map((candidate) => candidate.position.positionId),
  );
  const markets = await context.engine.getAllMarkets();
  const market = markets.find((candidate) => candidate.productId === productId);
  assert.ok(
    market,
    'BTC perpetual market must exist to open the test position',
  );
  const amount = BigNumber.maximum(
    market.minSize.div(market.product.oraclePrice),
    market.sizeIncrement,
  )
    .div(market.sizeIncrement)
    .integerValue(BigNumber.ROUND_CEIL)
    .multipliedBy(market.sizeIncrement);
  const price = market.product.oraclePrice
    .multipliedBy(1.1)
    .div(market.priceIncrement)
    .integerValue(BigNumber.ROUND_CEIL)
    .multipliedBy(market.priceIncrement);
  const opened = await context.engine.placeOrder({
    productId,
    verifyingAddr: getOrderVerifyingAddress(productId),
    chainId: context.chainId,
    nonce: getOrderNonce(),
    order: {
      ...viewAs,
      amount,
      price,
      expiration: getExpiration(),
      appendix: packOrderAppendix({
        orderExecutionType: 'ioc',
        isolated: {
          margin: price
            .multipliedBy(amount)
            .div(5)
            .integerValue(BigNumber.ROUND_CEIL),
        },
      }),
    },
  });
  assert.equal(
    opened.status,
    'success',
    'IOC order should open the test position',
  );
  const deadline = Date.now() + TEST_TIMEOUTS.DEFAULT;
  while (Date.now() < deadline) {
    const positions = await mobile
      .getSelfFeedPositions({ viewAs, productId, limit: 50 })
      .catch((error: unknown) => {
        // The new fill is still being projected; poll again
        if (isFeedDataUnavailable(error)) return undefined;
        throw error;
      });
    const candidate = positions?.positions.find(
      (position) =>
        !existingIds.has(position.position.positionId) &&
        position.position.marginMode === 'isolated' &&
        position.canPublish &&
        position.canDrawAnalysis,
    );
    if (candidate) return candidate;
    await delay(TEST_DELAYS.LONG);
  }
  throw new Error(
    'The IOC order did not produce a new publishable position before the projection deadline',
  );
}

/**
 * Waits for the next window of the mobile service's per-IP rate limit, which budgets request weight over
 * aligned 10-second windows. Tests that spend a large share of that budget, or follow one that did, start on a
 * fresh window.
 */
async function waitForRateLimitWindow(): Promise<void> {
  await delay(
    MOBILE_RATE_LIMIT_WINDOW_MS -
      (Date.now() % MOBILE_RATE_LIMIT_WINDOW_MS) +
      TEST_DELAYS.LONG,
  );
}

function isFeedDataUnavailable(error: unknown): boolean {
  return (
    error instanceof MobileServerFailureError &&
    error.errorCode === MOBILE_ERROR_CODES.SOCIAL_FEED_DATA_UNAVAILABLE
  );
}

function getPositionId(item: MobileSocialFeedItem): string | undefined {
  if (item.kind === 'tip') return undefined;
  if (item.kind === 'trade_row') return item.positionId;
  if (item.kind === 'reply')
    return (
      item.attachedPosition?.positionId ?? item.original.position?.positionId
    );
  return item.position.positionId;
}

function getSessionParams(session: MobileSocialFeedReadSession) {
  assertNonEmptyString(session.sessionId, 'session.sessionId');
  assertNonEmptyString(session.viewerToken, 'session.viewerToken');
  return { sessionId: session.sessionId, viewerToken: session.viewerToken };
}

function assertPosition(position: MobileSocialFeedPositionCard) {
  assertNonEmptyString(position.positionId, 'position.positionId');
  assertEnumMember(
    position.state,
    MOBILE_SOCIAL_FEED_POSITION_STATES,
    'position.state',
  );
  assertEnumMember(
    position.displayBasis,
    MOBILE_SOCIAL_FEED_POSITION_DISPLAY_BASES,
    'position.displayBasis',
  );
  assertEnumMember(
    position.historyQuality,
    MOBILE_SOCIAL_FEED_HISTORY_QUALITIES,
    'position.historyQuality',
  );
  assertEnumMember(
    position.pnl.basis,
    MOBILE_SOCIAL_FEED_PNL_BASES,
    'position.pnl.basis',
  );
  assertEnumMember(
    position.pnl.mode,
    MOBILE_SOCIAL_FEED_PNL_MODES,
    'position.pnl.mode',
  );
  assertEnumMember(
    position.pnl.quality,
    MOBILE_SOCIAL_FEED_PNL_QUALITIES,
    'position.pnl.quality',
  );
  assertBigNumberFinite(position.quantity, 'position.quantity');
  assertBigNumberFinite(position.notional, 'position.notional');
  assert.ok(position.quantity.isInteger());
  assert.ok(position.notional.isInteger());
  if (position.entryPrice !== null)
    assertBigNumberFinite(position.entryPrice, 'position.entryPrice');
  if (position.pnl.amount !== null)
    assertBigNumberFinite(position.pnl.amount, 'position.pnl.amount');
}

function assertNoRoi(position: MobileSocialFeedPositionCard) {
  assert.equal(Object.hasOwn(position, 'roiBasis'), false);
}

function assertRoi(roi: MobileSocialFeedRoiBasis | undefined) {
  assert.ok(roi, 'ROI basis must be retained by history and updates');
  assertEnumMember(
    roi.basis,
    MOBILE_SOCIAL_FEED_ROI_BASIS_TYPES,
    'roiBasis.basis',
  );
  assertEnumMember(
    roi.quality,
    MOBILE_SOCIAL_FEED_ROI_BASIS_QUALITIES,
    'roiBasis.quality',
  );
  assert.ok(roi.asOfMs === null || Number.isSafeInteger(roi.asOfMs));
  if (roi.amount !== null) {
    assertBigNumberFinite(roi.amount, 'roiBasis.amount');
    assert.ok(roi.amount.isInteger());
  }
}
