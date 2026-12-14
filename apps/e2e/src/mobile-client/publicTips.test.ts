import {
  GetMobileFeedCommentsParams,
  GetMobileFeedItemParams,
  MOBILE_ERROR_CODES,
  MobileClient,
  MobileServerFailureError,
  MobileSocialFeedCommentsPage,
  MobileSocialFeedPage,
  MobileSocialFeedReply,
  MobileSocialFeedTip,
  MobileSocialFeedType,
} from '@nadohq/mobile-client';
import { Subaccount, subaccountToHex } from '@nadohq/shared';
import BigNumber from 'bignumber.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, beforeEach, describe, test, TestContext } from 'node:test';
import { asRecord } from '../utils/asRecord';
import { assertRejectsWithMobileErrorCode } from '../utils/assertRejectsWithMobileErrorCode';
import {
  assertArray,
  assertBoolean,
  assertNonEmptyString,
  assertNonNegativeInteger,
  assertNullableString,
} from '../utils/assertions';
import { delay } from '../utils/delay';
import { getMobileSignedParams } from '../utils/getMobileSignedParams';
import { createTestContext } from '../utils/runWithContext';
import {
  assertMobileSocialFeedCompactCardTimestamp,
  assertMobileSocialFeedOriginalTimestamps,
} from '../utils/shapeAssertions';
import { TEST_DELAYS, TEST_TIMEOUTS } from '../utils/testConstants';

const tipOnlyFeedTypes: MobileSocialFeedType[] = ['tips'];

void describe(
  '[mobile-client]: public Tips and mixed threads',
  { timeout: TEST_TIMEOUTS.LONG },
  () => {
    let mobile: MobileClient;
    let viewAs: Subaccount;

    before(() => {
      const context = createTestContext();
      mobile = new MobileClient({ url: context.endpoints.mobile });
      viewAs = getMobileSignedParams(context);
    });

    beforeEach(async () => {
      await delay(TEST_DELAYS.STANDARD);
    });

    void test('reads mixed For You and Friends feeds with public Tips supported by default', async () => {
      for (const request of [
        () =>
          mobile.getForYouFeed({
            viewAs,
            limit: 20,
          }),
        () =>
          mobile.getFriendsFeed({
            viewAs,
            limit: 20,
          }),
      ]) {
        const page = await request();
        assert.ok(Array.isArray(page.items));
        for (const item of page.items) {
          if (item.kind === 'tip') assertPublicTip(item);
        }
      }
    });

    void test('filters public Tips and preserves the filter while paging', async () => {
      const page = await mobile.getForYouFeed({
        viewAs,
        feedTypes: tipOnlyFeedTypes,
        limit: 20,
      });
      assert.ok(Array.isArray(page.items));
      for (const item of page.items) {
        assert.ok(item.kind === 'tip');
        assertPublicTip(item);
      }
      if (page.nextCursor !== null) {
        const next = await mobile.getForYouFeed({
          viewAs,
          feedTypes: tipOnlyFeedTypes,
          limit: 20,
          cursor: page.nextCursor,
          sessionId: page.readSession.sessionId,
          viewerToken: page.readSession.viewerToken,
        });
        assert.equal(next.readSession.sessionId, page.readSession.sessionId);
        for (const item of next.items) assert.equal(item.kind, 'tip');
      }
    });

    void test('accepts the Tips-only filter on the Top Traders feed', async () => {
      const page = await mobile.getTopTradersFeed({
        viewAs,
        feedTypes: tipOnlyFeedTypes,
        limit: 20,
      });
      assert.ok(Array.isArray(page.items));
      for (const item of page.items) {
        assert.ok(item.kind === 'tip');
        assertPublicTip(item);
      }
    });

    void test('rejects a legacy profile feed session when enabling Tips without a cursor', async () => {
      const subaccount = subaccountToHex(viewAs);
      const limit = 1;
      const legacyResponse = await mobile.axiosInstance.post<unknown>(
        `${mobile.opts.url}/public_query`,
        {
          type: 'profile_feed',
          subaccount,
          view_as: subaccount,
          feed_types: tipOnlyFeedTypes,
          include_tips: false,
          limit,
        },
      );
      assert.equal(legacyResponse.status, 200);
      const legacyPage = asRecord(legacyResponse.data, 'legacy profile feed');
      assert.equal(legacyPage.status, 'success');
      const legacySession = asRecord(legacyPage.read_session, 'legacy session');
      const sessionId = legacySession.session_id;
      const viewerToken = legacySession.viewer_token;
      assert.ok(typeof sessionId === 'string' && sessionId.length > 0);
      assert.ok(typeof viewerToken === 'string' && viewerToken.length > 0);

      await assert.rejects(
        () =>
          mobile.getProfileFeed({
            subaccount: viewAs,
            viewAs,
            feedTypes: tipOnlyFeedTypes,
            limit,
            sessionId,
            viewerToken,
          }),
        (error: unknown) => {
          assert.ok(error instanceof MobileServerFailureError);
          assert.equal(
            error.errorCode,
            MOBILE_ERROR_CODES.SOCIAL_FEED_SESSION_MISMATCH,
          );
          assert.equal(error.httpStatus, 400);
          return true;
        },
      );
    });

    void test('reads a public Tip from the profile of a live Tip sender', async (testContext) => {
      const detail = await getLiveTipDetail(mobile, viewAs, testContext);
      if (!detail) return;

      let page: MobileSocialFeedPage;
      try {
        page = await mobile.getProfileFeed({
          subaccount: detail.item.sender.subaccount,
          viewAs,
          feedTypes: tipOnlyFeedTypes,
          limit: 50,
        });
      } catch (error: unknown) {
        if (isContentUnavailable(error)) {
          testContext.skip('The selected Tip sender profile is unreadable.');
          return;
        }
        throw error;
      }

      let matchingTip: MobileSocialFeedTip | undefined;
      for (const item of page.items) {
        assert.ok(
          item.kind === 'tip',
          'The Tips-only profile should return only Tips.',
        );
        if (item.tipId === detail.item.tipId) matchingTip = item;
      }
      if (!matchingTip) {
        testContext.skip('The selected Tip is absent from the profile page.');
        return;
      }
      assertPublicTip(matchingTip);
    });

    void test('requires a fresh session when continuing a legacy feed without Tips', async (testContext) => {
      const legacyResponse = await mobile.axiosInstance.post<unknown>(
        `${mobile.opts.url}/public_query`,
        {
          type: 'for_you_feed',
          include_tips: false,
          view_as: subaccountToHex(viewAs),
          limit: 1,
        },
      );
      assert.equal(legacyResponse.status, 200);
      const legacyPage = asRecord(legacyResponse.data, 'legacy Feed response');
      assert.equal(legacyPage.status, 'success');
      assertArray(legacyPage.items, 'legacy Feed items');
      const legacySession = asRecord(legacyPage.read_session, 'legacy session');
      const sessionId = legacySession.session_id;
      const viewerToken = legacySession.viewer_token;
      assert.ok(typeof sessionId === 'string' && sessionId.length > 0);
      assert.ok(typeof viewerToken === 'string' && viewerToken.length > 0);
      const cursor = legacyPage.next_cursor;
      if (cursor === null) {
        testContext.skip(
          'The released legacy Feed has no next page to verify session migration.',
        );
        return;
      }
      assert.ok(typeof cursor === 'string' && cursor.length > 0);
      await assert.rejects(
        () =>
          mobile.getForYouFeed({
            viewAs,
            sessionId,
            viewerToken,
            cursor,
            limit: 1,
          }),
        (error: unknown) => {
          assert.ok(error instanceof MobileServerFailureError);
          assert.equal(
            error.errorCode,
            MOBILE_ERROR_CODES.SOCIAL_FEED_SESSION_MISMATCH,
          );
          assert.equal(error.httpStatus, 400);
          return true;
        },
      );
      const freshPage = await mobile.getForYouFeed({
        viewAs,
        viewerToken,
        limit: 1,
      });
      assert.notEqual(freshPage.readSession.sessionId, sessionId);
      assert.ok(Array.isArray(freshPage.items));
    });

    void test('returns typed service validation errors for missing or conflicting item selectors', async () => {
      for (const params of [
        {},
        { itemId: randomUUID(), tipId: randomUUID() },
      ]) {
        await assertRejectsWithMobileErrorCode(
          // Simulate JavaScript callers that cannot rely on the client selector union.
          () =>
            mobile.getFeedItem(params as unknown as GetMobileFeedItemParams),
          MOBILE_ERROR_CODES.INVALID_SOCIAL_FEED_PARAMS,
        );
      }
    });

    void test('returns typed service validation errors for conflicting comment anchors and cursors', async () => {
      const rootItemId = randomUUID();
      const anchorReplyId = randomUUID();
      const anchorTipItemId = randomUUID();
      for (const selectors of [
        { anchorReplyId, anchorTipItemId },
        { cursor: 'invalid-cursor', anchorReplyId },
        { cursor: 'invalid-cursor', anchorTipItemId },
      ]) {
        await assertRejectsWithMobileErrorCode(
          () =>
            mobile.getFeedComments({
              rootItemId,
              ...selectors,
            } as unknown as GetMobileFeedCommentsParams),
          MOBILE_ERROR_CODES.INVALID_SOCIAL_FEED_PARAMS,
        );
      }
    });

    void test('resolves a live Tip by payment ID and public Feed ID in the same session', async (testContext) => {
      const detail = await getLiveTipDetail(mobile, viewAs, testContext);
      if (!detail) return;
      const byItemId = await mobile.getFeedItem({
        itemId: detail.item.id,
        sessionId: detail.readSession.sessionId,
        viewerToken: detail.readSession.viewerToken,
        viewAs,
      });
      assert.ok(byItemId.item.kind === 'tip');
      assertPublicTip(byItemId.item);
      if (byItemId.item.original !== null && detail.item.original !== null) {
        assert.equal(
          byItemId.item.original.createdAtMs,
          detail.item.original.createdAtMs,
        );
      }
      assert.equal(byItemId.item.tipId, detail.item.tipId);
      assert.equal(
        byItemId.readSession.sessionId,
        detail.readSession.sessionId,
      );
    });

    void test('reads standalone Tip comments and retains its session while paging', async (testContext) => {
      const detail = await getLiveTipDetail(mobile, viewAs, testContext);
      if (!detail) return;
      const page = await mobile.getFeedComments({
        rootItemId: detail.item.id,
        viewAs,
        limit: 2,
      });
      assertCommentPage(page, detail.item.id, detail.item.createdAtMs);
      assert.equal(page.anchorTipItemId, null);
      for (const group of page.comments) {
        assert.ok(group.kind === 'reply');
        assertTipReply(group, detail.item.id, detail.item.createdAtMs);
        for (const reply of group.replies)
          assertTipReply(reply, detail.item.id, detail.item.createdAtMs);
      }
      if (page.nextCursor !== null) {
        const next = await mobile.getFeedComments({
          rootItemId: detail.item.id,
          viewAs,
          sessionId: page.readSession.sessionId,
          viewerToken: page.readSession.viewerToken,
          cursor: page.nextCursor,
          limit: 2,
        });
        assertCommentPage(next, detail.item.id, detail.item.createdAtMs);
        assert.equal(next.readSession.sessionId, page.readSession.sessionId);
        const firstIds = new Set(page.comments.map((group) => group.id));
        for (const group of next.comments) assert.ok(!firstIds.has(group.id));
      }
      const firstReply = page.comments[0];
      if (firstReply) {
        const anchored = await mobile.getFeedComments({
          rootItemId: detail.item.id,
          viewAs,
          sessionId: page.readSession.sessionId,
          viewerToken: page.readSession.viewerToken,
          anchorReplyId: firstReply.id,
          limit: 2,
        });
        assertCommentPage(anchored, detail.item.id, detail.item.createdAtMs);
        assert.equal(anchored.anchorReplyId, firstReply.id);
        assert.ok(
          anchored.comments.some((group) => group.id === firstReply.id),
        );
      }
    });

    void test('anchors an original-post mixed thread to the Tip public Feed ID', async (testContext) => {
      const detail = await getLiveTipDetail(mobile, viewAs, testContext, true);
      if (!detail) return;
      const { originPostId: rootItemId, original } = detail.item;
      if (original === null) {
        testContext.skip(
          'The selected Tip origin became unreadable after discovery.',
        );
        return;
      }
      assert.ok(rootItemId);
      assert.equal(original.id, rootItemId);
      let page: MobileSocialFeedCommentsPage;
      try {
        page = await mobile.getFeedComments({
          rootItemId,
          viewAs,
          anchorTipItemId: detail.item.id,
          limit: 2,
        });
      } catch (error: unknown) {
        if (isContentUnavailable(error)) {
          testContext.skip(
            'The selected Tip origin became unreadable after discovery.',
          );
          return;
        }
        throw error;
      }
      assertCommentPage(page, rootItemId, original.createdAtMs);
      assert.equal(page.anchorTipItemId, detail.item.id);
      assert.equal(page.anchorReplyId, null);
      const tipGroup = page.comments.find(
        (group) => group.id === detail.item.id,
      );
      assert.ok(tipGroup?.kind === 'tip');
      assert.equal(tipGroup.tipId, detail.item.tipId);
      assertPublicTip(tipGroup);
    });

    void test('reads Tip update patches using its detail session', async (testContext) => {
      const detail = await getLiveTipDetail(mobile, viewAs, testContext);
      if (!detail) return;
      const updates = await mobile.getFeedUpdates({
        sessionId: detail.readSession.sessionId,
        viewerToken: detail.readSession.viewerToken,
        visibleItemIds: [detail.item.id],
        visiblePositionIds: [],
        viewportRevision: 0,
        requestSeq: 1,
      });
      const patch = updates.itemPatches.find(
        (candidate) => candidate.itemId === detail.item.id,
      );
      if (!patch) {
        assert.ok(
          updates.unavailableTargets.some(
            (target) => target.id === detail.item.id,
          ),
          'A readable Tip must produce its requested update patch.',
        );
        testContext.skip(
          'The selected Tip no longer produces a readable update patch.',
        );
        return;
      }
      assert.ok(patch);
      assert.equal(Object.hasOwn(patch, 'original'), true);
      if (patch.original != null) {
        assertMobileSocialFeedCompactCardTimestamp(
          patch.original,
          'patch.original',
        );
        if (detail.item.original !== null) {
          assert.equal(patch.original.id, detail.item.original.id);
          assert.equal(
            patch.original.createdAtMs,
            detail.item.original.createdAtMs,
          );
        }
      }
    });
  },
);

async function getLiveTipDetail(
  mobile: MobileClient,
  viewAs: Subaccount,
  testContext: TestContext,
  requireOrigin = false,
) {
  const page = await mobile.getForYouFeed({
    viewAs,
    feedTypes: tipOnlyFeedTypes,
    limit: 50,
  });
  const tip = page.items.find(
    (item): item is MobileSocialFeedTip =>
      item.kind === 'tip' &&
      (!requireOrigin ||
        (item.originPostId !== null &&
          item.originAvailability === 'available')),
  );
  if (!tip) {
    testContext.skip(
      requireOrigin
        ? 'No live public Tip has a readable original post.'
        : 'No live public Tip is available.',
    );
    return undefined;
  }
  try {
    assertPublicTip(tip);
    const detail = await mobile.getFeedItem({ tipId: tip.tipId, viewAs });
    assert.ok(detail.item.kind === 'tip');
    assertPublicTip(detail.item);
    assert.equal(detail.item.id, tip.id);
    if (detail.item.original !== null && tip.original !== null) {
      assert.equal(detail.item.original.id, tip.original.id);
      assert.equal(detail.item.original.createdAtMs, tip.original.createdAtMs);
    }
    return { ...detail, item: detail.item };
  } catch (error: unknown) {
    if (isContentUnavailable(error)) {
      testContext.skip(
        'The selected public Tip became unreadable after discovery.',
      );
      return undefined;
    }
    throw error;
  }
}

function assertPublicTip(tip: MobileSocialFeedTip): void {
  assertMobileSocialFeedOriginalTimestamps(tip, 'tip');
  assert.equal(tip.kind, 'tip');
  assert.notEqual(tip.id, tip.tipId);
  assertNonEmptyString(tip.id, 'Tip Feed ID');
  assertNonEmptyString(tip.tipId, 'Tip payment ID');
  assert.equal(tip.market, null);
  assert.equal(tip.drawing, null);
  assert.equal(tip.hasAnalysis, false);
  assert.equal(Object.hasOwn(tip, 'position'), false);
  assert.equal(tip.productId, 0);
  assert.equal(tip.visibility, 'public');
  assert.ok(BigNumber.isBigNumber(tip.netAmount));
  assert.ok(
    tip.netAmount.isFinite() &&
      tip.netAmount.isInteger() &&
      tip.netAmount.gt(0),
  );
  assertNullableString(tip.note, 'Tip note');
  assertNonEmptyString(tip.backgroundId, 'Tip background ID');
  assertNonEmptyString(tip.backgroundVersion, 'Tip background version');
  assert.equal(subaccountToHex(tip.sender.subaccount), tip.author.subaccount);
  for (const participant of [tip.sender, tip.recipient]) {
    assert.match(subaccountToHex(participant.subaccount), /^0x[0-9a-f]{64}$/i);
    assertNullableString(participant.displayName, 'participant.displayName');
    assertNullableString(participant.avatarUrl, 'participant.avatarUrl');
  }
  for (const timestamp of [
    tip.createdAtMs,
    tip.displayAtMs,
    tip.submittedAtMs,
    tip.creditedAtMs,
  ])
    assertNonNegativeInteger(timestamp, 'Tip timestamp');
  assertBoolean(tip.capabilities.canLike, 'Tip canLike');
  assertBoolean(tip.capabilities.canComment, 'Tip canComment');
  for (const reply of tip.commentPreview.items)
    assertTipReply(reply, tip.id, tip.createdAtMs);
}

function assertTipReply(
  reply: MobileSocialFeedReply,
  tipItemId: string,
  tipCreatedAtMs: number,
): void {
  assert.equal(reply.kind, 'reply');
  assert.equal(reply.market, null);
  assert.equal(reply.rootItemId, tipItemId);
  assert.equal(reply.original.id, tipItemId);
  assert.equal(reply.original.position, null);
  assert.equal(reply.original.createdAtMs, tipCreatedAtMs);
}

function assertCommentPage(
  page: MobileSocialFeedCommentsPage,
  rootItemId: string,
  rootCreatedAtMs: number,
): void {
  assert.equal(Object.hasOwn(page, 'anchorTipItemId'), true);
  assertNonNegativeInteger(page.totalCount, 'totalCount');
  assertNonNegativeInteger(page.topLevelCount, 'topLevelCount');
  assert.ok(page.totalCount >= page.topLevelCount);
  assert.ok(page.topLevelCount >= page.comments.length);
  assert.ok(
    page.totalCount >=
      page.comments.reduce(
        (count, group) => count + 1 + group.replies.length,
        0,
      ),
  );
  const ids = new Set<string>();
  for (const group of page.comments) {
    assert.ok(group.kind === 'reply' || group.kind === 'tip');
    if (group.kind === 'tip') assertPublicTip(group);
    else {
      assertMobileSocialFeedOriginalTimestamps(group, 'comment group');
      assert.equal(group.rootItemId, rootItemId);
      assert.equal(group.original.createdAtMs, rootCreatedAtMs);
    }
    assert.ok(!ids.has(group.id));
    ids.add(group.id);
    for (const reply of group.replies) {
      assertMobileSocialFeedOriginalTimestamps(reply, 'thread reply');
      assert.equal(reply.kind, 'reply');
      assert.equal(
        reply.rootItemId,
        group.kind === 'tip' ? group.id : rootItemId,
      );
      if (group.kind === 'tip')
        assertTipReply(reply, group.id, group.createdAtMs);
      else assert.equal(reply.original.createdAtMs, rootCreatedAtMs);
      assert.equal(Object.hasOwn(reply, 'replies'), false);
      assert.ok(!ids.has(reply.id));
      ids.add(reply.id);
    }
  }
}

function isContentUnavailable(error: unknown): boolean {
  return (
    error instanceof MobileServerFailureError &&
    error.errorCode === MOBILE_ERROR_CODES.SOCIAL_FEED_CONTENT_UNAVAILABLE
  );
}
