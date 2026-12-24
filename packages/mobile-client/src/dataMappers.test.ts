import { describe, expect, it } from '@jest/globals';
import { subaccountToHex } from '@nadohq/shared';
import BigNumber from 'bignumber.js';
import { createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { ink } from 'viem/chains';
import {
  mapMobileAttributeOrdersResult,
  mapMobileNotificationPayloadV2,
  mapMobileSocialFeedActionCandidate,
  mapMobileSocialFeedCommentsPage,
  mapMobileSocialFeedDrawingMutationResult,
  mapMobileSocialFeedDrawingResult,
  mapMobileSocialFeedItem,
  mapMobileSocialFeedItemPatch,
  mapMobileSocialFeedItemResponse,
  mapMobileSocialFeedMentionToServer,
  mapMobileSocialFeedPage,
  mapMobileSocialFeedPositionAction,
  mapMobileSocialFeedPositionChart,
  mapMobileSocialFeedPositionHistory,
  mapMobileSocialFeedPositionPatch,
  mapMobileSocialFeedPositionThoughts,
  mapMobileSocialFeedPost,
  mapMobileSocialFeedPresence,
  mapMobileSocialFeedRoiBasis,
  mapMobileSocialFeedThreadGroup,
  mapMobileSocialFeedTip,
  mapMobileSocialFeedTradeCard,
  mapMobileSocialFeedUpdates,
} from './dataMappers';
import { MobileClient } from './MobileClient';
import { MobileNotificationRoute } from './types/clientTypes';
import { MobileUnsupportedFeedItemError } from './types/MobileUnsupportedFeedItemError';
import {
  MobileNotificationTypeId,
  MobileServerNotificationPayloadV2,
  MobileServerNotificationRoute,
  MobileServerSocialFeedItem,
  MobileServerSocialFeedItemPatch,
  MobileServerSocialFeedPost,
  MobileServerSocialFeedReply,
  MobileServerSocialFeedRoiBasis,
  MobileServerSocialFeedTip,
} from './types/serverModelTypes';
import {
  MobileServerSocialFeedPositionHistoryResponse,
  MobileServerSocialFeedPositionThoughtsResponse,
} from './types/serverQueryTypes';
import { isMobileSocialFeedUploadedImage } from './utils';

const post: MobileServerSocialFeedPost = {
  id: '88888888-8888-4888-8888-888888888888',
  kind: 'post',
  has_analysis: true,
  author: {
    subaccount:
      '0x1111111111111111111111111111111111111111000000000000000000000000',
    username: 'alice',
    display_name: 'Alice',
    avatar_url: null,
    is_following: false,
    trader_badge: null,
    trading_style: null,
    trader_data_status: 'unavailable',
  },
  created_at_ms: 1791072000000,
  display_at_ms: 1791072000000,
  version: '1',
  market: {
    product_id: 2,
    symbol: 'BTC-PERP',
    logo_url: null,
    category: 'crypto',
    source_categories: ['crypto'],
  },
  capabilities: {
    can_like: true,
    can_comment: true,
    can_record_view: true,
  },
  images: [],
  text: 'BTC 回踩后继续持有多仓。',
  mentions: [],
  position: {
    position_id: '22222222-2222-4222-8222-222222222222',
    source: 'nado',
    product_id: 2,
    market: {
      product_id: 2,
      symbol: 'BTC-PERP',
      logo_url: null,
      category: 'crypto',
      source_categories: ['crypto'],
    },
    display_basis: 'current_position',
    direction: 'long',
    margin_mode: 'cross',
    state: 'open',
    entry_price_x18: '100000000000000000000000',
    quantity_x18: '100000000000000000',
    notional_x18: '10200000000000000000000',
    leverage: {
      value: null,
      basis: 'not_applicable',
    },
    leverage_at_ms: null,
    pnl: {
      amount_x18: '200000000000000000000',
      basis: 'unrealized_excl_fees_funding',
      mode: 'live',
      as_of_ms: 1791072060000,
      quality: 'ready',
    },
    snapshot_at_ms: null,
    state_as_of_ms: 1791072060000,
    position_version: '3',
    history_quality: 'complete',
  },
  interaction: {
    like_count: 0,
    comment_count: 0,
    view_count: 0,
    liked_by_me: false,
  },
  comment_preview: {
    items: [],
    total_count: 0,
    next_cursor: null,
  },
  drawing: {
    data: {
      example: 'frontend-defined drawing document',
    },
    created_at_ms: 1791072000000,
    updated_at_ms: 1791072000000,
  },
};
const reply: MobileServerSocialFeedReply = {
  id: '33333333-3333-4333-8333-333333333333',
  kind: 'reply',
  has_analysis: false,
  author: {
    subaccount:
      '0x2222222222222222222222222222222222222222000000000000000000000000',
    username: 'bob',
    display_name: 'Bob',
    avatar_url: null,
    is_following: false,
    trader_badge: null,
    trading_style: null,
    trader_data_status: 'unavailable',
  },
  created_at_ms: 1791072120000,
  display_at_ms: 1791072120000,
  version: '1',
  market: {
    product_id: 2,
    symbol: 'BTC-PERP',
    logo_url: null,
    category: 'crypto',
    source_categories: ['crypto'],
  },
  capabilities: {
    can_like: false,
    can_comment: true,
    can_record_view: false,
  },
  images: [],
  text: '我会继续观察支撑位。',
  mentions: [],
  root_item_id: '11111111-1111-4111-8111-111111111111',
  reply_to_author: null,
  attached_position: null,
  attachment_status: 'none',
  original: {
    id: '11111111-1111-4111-8111-111111111111',
    created_at_ms: post.created_at_ms,
    author: {
      subaccount:
        '0x1111111111111111111111111111111111111111000000000000000000000000',
      username: 'alice',
      display_name: 'Alice',
      avatar_url: null,
      is_following: false,
      trader_badge: null,
      trading_style: null,
      trader_data_status: 'unavailable',
    },
    text_excerpt: 'BTC 回踩后继续持有多仓。',
    position: {
      position_id: '22222222-2222-4222-8222-222222222222',
      source: 'nado',
      market: {
        product_id: 2,
        symbol: 'BTC-PERP',
        logo_url: null,
        category: 'crypto',
        source_categories: ['crypto'],
      },
      direction: 'long',
      state: 'open',
      notional_x18: '10200000000000000000000',
    },
    has_analysis: false,
  },
  interaction: {
    like_count: 0,
    comment_count: 0,
    view_count: 0,
    liked_by_me: false,
  },
  drawing: null,
};

function makePublicTip(
  overrides: Partial<MobileServerSocialFeedTip> = {},
): MobileServerSocialFeedTip {
  return {
    id: '55555555-5555-4555-8555-555555555555',
    kind: 'tip',
    has_analysis: false,
    drawing: null,
    author: post.author,
    created_at_ms: 1791072200000,
    display_at_ms: 1791072199000,
    version: '7',
    market: null,
    capabilities: { ...post.capabilities, can_tip: false },
    tip_id: '66666666-6666-4666-8666-666666666666',
    sender: {
      subaccount: post.author.subaccount,
      display_name: null,
      avatar_url: null,
    },
    recipient: {
      subaccount: reply.author.subaccount,
      display_name: 'Bob',
      avatar_url: null,
    },
    product_id: 0,
    net_amount_x18: '900719925474099312345678901',
    visibility: 'public',
    note: null,
    background_id: 'tip-16',
    background_version: 'v1',
    origin_post_id: null,
    origin_availability: null,
    original: null,
    submitted_at_ms: 1791072180000,
    credited_at_ms: 1791072199000,
    interaction: { ...post.interaction, liked_by_me: null },
    comment_preview: { items: [], total_count: 0, next_cursor: null },
    ...overrides,
  };
}

function makeTipReply(
  tip: MobileServerSocialFeedTip,
  overrides: Partial<MobileServerSocialFeedReply> = {},
): MobileServerSocialFeedReply {
  return {
    ...reply,
    market: null,
    root_item_id: tip.id,
    original: {
      id: tip.id,
      author: tip.author,
      created_at_ms: tip.created_at_ms,
      text_excerpt: 'Thank you 🙌',
      position: null,
      has_analysis: false,
    },
    ...overrides,
  };
}

const history: MobileServerSocialFeedPositionHistoryResponse = {
  owner: post.author,
  position: {
    position_id: '22222222-2222-4222-8222-222222222222',
    source: 'nado',
    product_id: 2,
    market: {
      product_id: 2,
      symbol: 'BTC-PERP',
      logo_url: null,
      category: 'crypto',
      source_categories: ['crypto'],
    },
    display_basis: 'current_position',
    direction: 'long',
    margin_mode: 'cross',
    state: 'open',
    entry_price_x18: '100000000000000000000000',
    quantity_x18: '100000000000000000',
    notional_x18: '10200000000000000000000',
    leverage: {
      value: null,
      basis: 'not_applicable',
    },
    leverage_at_ms: null,
    pnl: {
      amount_x18: '200000000000000000000',
      basis: 'unrealized_excl_fees_funding',
      mode: 'live',
      as_of_ms: 1791072060000,
      quality: 'ready',
    },
    snapshot_at_ms: null,
    state_as_of_ms: 1791072060000,
    position_version: '3',
    history_quality: 'complete',
    estimated_liquidation_price_x18: null,
    funding_pnl_x18: '0',
    funding_basis: 'remaining_position',
    liquidation_price_quality: 'unavailable',
    liquidation_price_as_of_ms: null,
    funding_quality: 'ready',
    funding_as_of_ms: 1791072060000,
  },
  summary: {
    action_count: 1,
    take_count: 1,
  },
  timeline: [
    {
      kind: 'action',
      action: {
        id: '44444444-4444-4444-8444-444444444444',
        position_id: '22222222-2222-4222-8222-222222222222',
        action: 'opened',
        direction: 'long',
        margin_mode: 'cross',
        quantity_before_x18: '0',
        quantity_after_x18: '100000000000000000',
        executed_quantity_x18: '100000000000000000',
        executed_notional_x18: '10000000000000000000000',
        average_price_x18: '100000000000000000000000',
        entry_price_before_x18: null,
        realized_pnl_delta_x18: '0',
        leverage: {
          value: null,
          basis: 'not_applicable',
        },
        leverage_at_ms: null,
        first_event_at_ms: 1791072000000,
        last_event_at_ms: 1791072000000,
        version: '1',
        liquidation_oracle_price_x18: null,
        liquidation_notional_x18: null,
      },
      related_item_id: '11111111-1111-4111-8111-111111111111',
      related_take: {
        id: '11111111-1111-4111-8111-111111111111',
        kind: 'trade_card',
        has_analysis: false,
        author: {
          subaccount:
            '0x1111111111111111111111111111111111111111000000000000000000000000',
          username: 'alice',
          display_name: 'Alice',
          avatar_url: null,
          is_following: false,
          trader_badge: null,
          trading_style: null,
          trader_data_status: 'unavailable',
        },
        created_at_ms: 1791072000000,
        display_at_ms: 1791072000000,
        version: '1',
        market: {
          product_id: 2,
          symbol: 'BTC-PERP',
          logo_url: null,
          category: 'crypto',
          source_categories: ['crypto'],
        },
        capabilities: {
          can_like: true,
          can_comment: true,
          can_record_view: true,
        },
        images: [],
        text: '持有这一仓位，关注后续价格变化。',
        mentions: [],
        position: {
          position_id: '22222222-2222-4222-8222-222222222222',
          source: 'nado',
          product_id: 2,
          market: {
            product_id: 2,
            symbol: 'BTC-PERP',
            logo_url: null,
            category: 'crypto',
            source_categories: ['crypto'],
          },
          display_basis: 'current_position',
          direction: 'long',
          margin_mode: 'cross',
          state: 'open',
          entry_price_x18: '100000000000000000000000',
          quantity_x18: '100000000000000000',
          notional_x18: '10200000000000000000000',
          leverage: {
            value: null,
            basis: 'not_applicable',
          },
          leverage_at_ms: null,
          pnl: {
            amount_x18: '200000000000000000000',
            basis: 'unrealized_excl_fees_funding',
            mode: 'live',
            as_of_ms: 1791072060000,
            quality: 'ready',
          },
          snapshot_at_ms: null,
          state_as_of_ms: 1791072060000,
          position_version: '3',
          history_quality: 'complete',
        },
        interaction: {
          like_count: 12,
          comment_count: 0,
          view_count: 80,
          liked_by_me: false,
        },
        comment_preview: {
          items: [],
          total_count: 0,
          next_cursor: null,
        },
        drawing: null,
        action: 'opened',
      },
    },
  ],
  next_cursor: null,
  history_quality: 'complete',
  trading_context: {
    product_id: 2,
    suggested_direction: 'long',
    viewer_position_id: '22222222-2222-4222-8222-222222222222',
    can_reduce: true,
    resolution: 'unique',
    candidates: [
      {
        position_id: '22222222-2222-4222-8222-222222222222',
        identity_subaccount:
          '0x1111111111111111111111111111111111111111000000000000000000000000',
        trading_subaccount:
          '0x1111111111111111111111111111111111111111000000000000000000000000',
        product_id: 2,
        margin_mode: 'cross',
        iso_subaccount_name: null,
        direction: 'long',
        state_as_of_ms: 1791072060000,
      },
    ],
  },
  read_session: {
    session_id: '66666666-6666-4666-8666-666666666666',
    mode: 'position',
    expires_at_ms: 1791072900000,
    update_cursor: null,
    viewer_token: 'viewer_example_opaque',
  },
};

const roiBasis: MobileServerSocialFeedRoiBasis = {
  amount_x18: '9007199254740993123456789',
  basis: 'cross_initial_margin',
  as_of_ms: 1791072060000,
  quality: 'ready',
};

describe('[mobile-client]: content mapping', () => {
  it('rejects unsupported feed item kinds with the typed error', () => {
    const server = {
      kind: 'future_kind',
    } as unknown as MobileServerSocialFeedItem;
    expect(() => mapMobileSocialFeedItem(server)).toThrow(
      MobileUnsupportedFeedItemError,
    );
    expect(() => mapMobileSocialFeedItem(server)).toThrow('future_kind');
  });

  it.each([
    { label: 'timeline entry', entry: { kind: 'future_kind' } },
    {
      label: 'history take',
      entry: { kind: 'take', item: { kind: 'future_kind' } },
    },
  ])(
    'rejects unsupported $label kinds before accessing their payload',
    ({ entry }) => {
      const server = {
        ...history,
        timeline: [entry],
      } as unknown as MobileServerSocialFeedPositionHistoryResponse;
      expect(() => mapMobileSocialFeedPositionHistory(server)).toThrow(
        MobileUnsupportedFeedItemError,
      );
      expect(() => mapMobileSocialFeedPositionHistory(server)).toThrow(
        'future_kind',
      );
    },
  );

  it('maps shared post and trade card fields consistently, including history takes', () => {
    const serverCard = {
      ...post,
      kind: 'trade_card',
      action: 'opened',
    } as const;
    const mappedPost = mapMobileSocialFeedItem(post);
    const mappedCard = mapMobileSocialFeedTradeCard(serverCard);
    expect(mappedCard).toEqual({
      ...mappedPost,
      kind: 'trade_card',
      action: 'opened',
    });
    const mappedHistory = mapMobileSocialFeedPositionHistory({
      ...history,
      timeline: [
        { kind: 'take', item: post },
        { kind: 'take', item: serverCard },
      ],
    });
    expect(mappedHistory.timeline).toEqual([
      { kind: 'take', item: mappedPost },
      { kind: 'take', item: mappedCard },
    ]);
  });

  it.each([
    'position_closed',
    'already_published',
    'unavailable',
    null,
  ] as const)('preserves action publication reason %s', (reason) => {
    const candidate = mapMobileSocialFeedActionCandidate({
      action_id: 'action',
      position_id: post.position.position_id,
      action: 'opened',
      can_publish: reason === null,
      unavailable_reason: reason,
    });
    expect(candidate.unavailableReason).toBe(reason);
    expect(candidate.canPublish).toBe(reason === null);
  });

  it('maps a Hyperliquid position with no margin mode, stated cross leverage and a linked author', () => {
    const mapped = mapMobileSocialFeedPost({
      ...post,
      author: { ...post.author, linked: true },
      position: {
        ...post.position,
        source: 'hyperliquid',
        margin_mode: null,
        leverage: { value: '5', basis: 'effective' },
        leverage_at_ms: 1791072000000,
        pnl: { ...post.position.pnl, amount_x18: null, quality: 'unavailable' },
      },
    });

    expect(mapped.author.linked).toBe(true);
    expect(mapped.position.source).toBe('hyperliquid');
    expect(mapped.position.marginMode).toBeNull();
    expect(mapped.position.leverage).toEqual({
      value: '5',
      basis: 'effective',
    });
    expect(mapped.position.pnl.amount).toBeNull();
    expect('linked' in mapMobileSocialFeedPost(post).author).toBe(false);
  });

  it('maps all supported item kinds without dropping items or page metadata', () => {
    const items: MobileServerSocialFeedItem[] = [
      {
        ...post,
        id: '11111111-1111-4111-8111-111111111111',
        kind: 'trade_card',
        action: 'opened',
      },
      {
        ...post,
        id: '44444444-4444-4444-8444-444444444444',
        kind: 'trade_row',
        action: 'increased',
        position_id: post.position.position_id,
        source: 'nado',
        direction: 'long',
        margin_mode: 'cross',
        leverage: { value: null, basis: 'not_applicable' },
        leverage_at_ms: null,
        trade_count: 2,
        quantity_x18: '100000000000000000',
        notional_x18: '10200000000000000000000',
        average_price_x18: '102000000000000000000000',
      },
      post,
      reply,
      makePublicTip(),
    ];
    const page = mapMobileSocialFeedPage({
      items,
      read_session: { ...history.read_session, mode: 'feed' },
      next_cursor: 'NextCursor',
      watermark: 'Watermark',
    });

    expect(page.items.map(({ id, kind }) => ({ id, kind }))).toEqual(
      items.map(({ id, kind }) => ({ id, kind })),
    );
    expect(page.items[0]).toMatchObject({
      kind: 'trade_card',
      action: 'opened',
    });
    expect(page.items[1]).toMatchObject({ kind: 'trade_row', tradeCount: 2 });
    expect(page.items[2]).toMatchObject({ kind: 'post', text: post.text });
    expect(page.items[3]).toMatchObject({
      kind: 'reply',
      rootItemId: reply.root_item_id,
    });
    expect(page.nextCursor).toBe('NextCursor');
    expect(page.watermark).toBe('Watermark');
    expect(page.readSession).toMatchObject({
      mode: 'feed',
      sessionId: history.read_session.session_id,
      viewerToken: history.read_session.viewer_token,
    });
  });

  it('preserves placement and divider offsets with and without ranking metadata', () => {
    const oldPage = {
      items: [post, reply],
      read_session: { ...history.read_session, mode: 'feed' as const },
      next_cursor: null,
      watermark: 'Watermark',
    };
    const legacyPage = mapMobileSocialFeedPage(oldPage);
    expect(legacyPage).not.toHaveProperty('caughtUpIndex');
    expect(legacyPage.items[0]).not.toHaveProperty('surfaceReason');

    for (const offset of [null, 0, 1, oldPage.items.length]) {
      const page = mapMobileSocialFeedPage({
        ...oldPage,
        caught_up_index: offset,
        items: [
          { ...post, surface_reason: 'unseen' },
          { ...reply, surface_reason: 'recent' },
        ],
      });
      expect(page.caughtUpIndex).toBe(offset);
      expect(page.items.map(({ id }) => id)).toEqual([post.id, reply.id]);
      expect(page.items.map(({ surfaceReason }) => surfaceReason)).toEqual([
        'unseen',
        'recent',
      ]);
    }
  });

  it('maps empty image arrays in feeds, item details, and comments', () => {
    const serverReply = { ...reply };
    const serverPost = {
      ...post,
      comment_preview: {
        ...post.comment_preview,
        items: [serverReply],
      },
    };
    const serverCard = {
      ...serverPost,
      kind: 'trade_card',
      action: 'opened',
    } as const;
    const items: MobileServerSocialFeedItem[] = [
      serverPost,
      serverCard,
      serverReply,
    ];
    const page = mapMobileSocialFeedPage({
      items,
      next_cursor: null,
      watermark: 'Watermark',
      read_session: history.read_session,
    });
    expect(page.items).toMatchObject([
      {
        kind: 'post',
        images: [],
        commentPreview: { items: [{ images: [] }] },
      },
      {
        kind: 'trade_card',
        images: [],
        commentPreview: { items: [{ images: [] }] },
      },
      { kind: 'reply', images: [] },
    ]);
    for (const item of items) {
      expect(
        mapMobileSocialFeedItemResponse({
          item,
          read_session: history.read_session,
        }).item,
      ).toMatchObject({ kind: item.kind, images: [] });
    }
    const comments = mapMobileSocialFeedCommentsPage({
      comments: [{ ...serverReply, replies: [] }],
      total_count: 1,
      top_level_count: 1,
      next_cursor: null,
      previous_cursor: null,
      anchor_reply_id: null,
      read_session: history.read_session,
    });
    expect(comments.comments).toMatchObject([{ kind: 'reply', images: [] }]);
  });

  it('maps feed images and read sessions without obsolete view tracking', () => {
    const mapped = mapMobileSocialFeedItem({
      ...post,
      images: [
        {
          image_id: '88888888-8888-4888-8888-888888888888',
          url: '/v1/mobile/feed/images/88888888-8888-4888-8888-888888888888/standard',
          width: 1024,
          height: 256,
          content_type: 'image/png',
          byte_size: 123456,
          thumbnail: {
            url: '/v1/mobile/feed/images/88888888-8888-4888-8888-888888888888/thumbnail',
            width: 512,
            height: 128,
          },
        },
      ],
    });
    expect(mapped.kind).toBe('post');
    if (mapped.kind !== 'post') throw new Error('Expected post');
    expect(mapped.images).toEqual([
      {
        imageId: '88888888-8888-4888-8888-888888888888',
        url: '/v1/mobile/feed/images/88888888-8888-4888-8888-888888888888/standard',
        width: 1024,
        height: 256,
        contentType: 'image/png',
        byteSize: 123456,
        thumbnail: {
          url: '/v1/mobile/feed/images/88888888-8888-4888-8888-888888888888/thumbnail',
          width: 512,
          height: 128,
        },
      },
    ]);
    expect(
      mapMobileSocialFeedPage({
        items: [],
        next_cursor: null,
        watermark: 'w',
        read_session: history.read_session,
      }).readSession,
    ).toEqual({
      sessionId: history.read_session.session_id,
      mode: history.read_session.mode,
      expiresAtMs: history.read_session.expires_at_ms,
      updateCursor: history.read_session.update_cursor,
      viewerToken: history.read_session.viewer_token,
    });
  });

  it('maps posts, drawings, reply previews, and nullable badges from the documented response', () => {
    const mapped = mapMobileSocialFeedItem({
      ...post,
      comment_preview: { items: [reply], total_count: 1, next_cursor: null },
    });
    expect(mapped.kind).toBe('post');
    if (mapped.kind !== 'post') throw new Error('Expected post');
    expect(mapped.text).toBe(post.text);
    expect(mapped.drawing?.data).toEqual(post.drawing?.data);
    expect(mapped.author.traderBadge).toBeNull();
    expect(mapped.position.quantity.toFixed()).toBe(post.position.quantity_x18);
    expect(mapped.position.notional.toFixed()).toBe(post.position.notional_x18);
    expect(mapped.commentPreview.items[0].kind).toBe('reply');
    expect(mapped.commentPreview.items[0].rootItemId).toBe(reply.root_item_id);
    expect(
      mapped.commentPreview.items[0].original.author.traderBadge,
    ).toBeNull();
    expect(mapped.commentPreview.items[0].attachedPosition).toBeNull();
    expect(mapped.commentPreview.items[0].attachmentStatus).toBe('none');
    expect(mapped.commentPreview.items[0]).not.toHaveProperty('replyToItemId');
  });

  it.each([false, 0, { lines: [] }])(
    'preserves valid drawing data %p rather than treating it as missing',
    (data) => {
      const result = mapMobileSocialFeedDrawingResult({
        item_id: post.id,
        item_version: '9',
        drawing: { data, created_at_ms: 10, updated_at_ms: 20 },
      });
      expect(result.drawing).toEqual({
        data,
        createdAtMs: 10,
        updatedAtMs: 20,
      });
    },
  );

  it.each([false, 0, null, { lines: [] }])(
    'maps saved drawing mutations with non-null drawings and data %p',
    (data) => {
      const result = mapMobileSocialFeedDrawingMutationResult({
        item_id: post.id,
        item_version: '9',
        drawing: { data, created_at_ms: 10, updated_at_ms: 20 },
      });
      expect(result.itemId).toBe(post.id);
      expect(result.itemVersion).toBe('9');
      expect(result.drawing.data).toEqual(data);
      expect(result.drawing).toEqual({
        data,
        createdAtMs: 10,
        updatedAtMs: 20,
      });
    },
  );

  it('distinguishes missing drawings and explicit attachment clearing from omitted patches', () => {
    expect(
      mapMobileSocialFeedDrawingResult({
        item_id: post.id,
        item_version: '1',
        drawing: null,
      }).drawing,
    ).toBeNull();
    const patch = {
      item_id: reply.id,
      version: '2',
      author: reply.author,
      display_at_ms: 22,
    };
    expect(mapMobileSocialFeedItemPatch(patch)).not.toHaveProperty(
      'attachedPosition',
    );
    expect(
      mapMobileSocialFeedItemPatch({
        ...patch,
        attached_position: null,
        attachment_status: 'unavailable',
      }),
    ).toMatchObject({
      attachedPosition: null,
      attachmentStatus: 'unavailable',
    });
    const attached = mapMobileSocialFeedItemPatch({
      ...patch,
      attached_position: post.position,
      attachment_status: 'visible',
    });
    expect(attached.attachedPosition?.positionId).toBe(
      post.position.position_id,
    );
    expect(attached.attachedPosition?.quantity.toFixed()).toBe(
      post.position.quantity_x18,
    );
  });

  it('maps a position session, related takes, history metrics, and trading targets', () => {
    const mapped = mapMobileSocialFeedPositionHistory(history);
    expect(mapped.readSession.mode).toBe('position');
    expect(mapped.readSession.viewerToken).toBe(
      history.read_session.viewer_token,
    );
    expect(mapped.summary).toEqual({
      actionCount: history.summary.action_count,
      takeCount: history.summary.take_count,
    });
    expect(mapped.tradingContext.viewerPositionId).toBe(
      history.trading_context.viewer_position_id,
    );
    expect(mapped.timeline[0].kind).toBe('action');
    expect(mapped.position.fundingPnl?.toFixed() ?? null).toBe(
      history.position.funding_pnl_x18,
    );
    expect(mapped.position.fundingBasis).toBe(history.position.funding_basis);
    const patch = mapMobileSocialFeedPositionPatch({
      ...post.position,
      current_position: {
        estimated_liquidation_price_x18: '2500123456789012345678',
        liquidation_price_quality: 'ready',
        liquidation_price_as_of_ms: 42,
        funding_pnl_x18: '-9007199254740993000001',
        funding_basis: 'remaining_position',
        funding_quality: 'ready',
        funding_as_of_ms: 42,
      },
    });
    expect(patch.currentPosition?.estimatedLiquidationPrice?.toFixed()).toBe(
      '2500.123456789012345678',
    );
    expect(patch.currentPosition?.fundingBasis).toBe('remaining_position');
    expect(patch.currentPosition?.fundingPnl?.toFixed()).toBe(
      '-9007199254740993000001',
    );
    expect(mapMobileSocialFeedPositionPatch(post.position)).not.toHaveProperty(
      'currentPosition',
    );
  });

  it('preserves ROI in history positions, takes, trade cards, and comment attachments', () => {
    const position = { ...post.position, roi_basis: roiBasis };
    const take: MobileServerSocialFeedPost = {
      ...post,
      position,
      comment_preview: {
        ...post.comment_preview,
        items: [
          {
            ...reply,
            attached_position: position,
            attachment_status: 'visible',
          },
        ],
      },
    };
    const action = history.timeline[0];
    if (action.kind !== 'action') throw new Error('Expected action fixture');
    const mapped = mapMobileSocialFeedPositionHistory({
      ...history,
      position: { ...history.position, roi_basis: roiBasis },
      timeline: [
        { kind: 'take', item: take },
        {
          ...action,
          related_take: { ...take, kind: 'trade_card', action: 'opened' },
        },
      ],
    });
    expect(mapped.position.roiBasis?.amount?.toFixed()).toBe(
      roiBasis.amount_x18,
    );
    expect(mapped.position.roiBasis).toMatchObject({
      basis: roiBasis.basis,
      asOfMs: roiBasis.as_of_ms,
      quality: 'ready',
    });
    for (const entry of mapped.timeline) {
      const item = entry.kind === 'take' ? entry.item : entry.relatedTake;
      expect(item?.position.roiBasis).toEqual(mapped.position.roiBasis);
      expect(item?.commentPreview.items[0].attachedPosition?.roiBasis).toEqual(
        mapped.position.roiBasis,
      );
    }
  });

  it('omits ROI when the position response omits its basis', () => {
    expect(mapMobileSocialFeedPositionPatch(post.position)).not.toHaveProperty(
      'roiBasis',
    );
  });

  it('maps ROI in position and attachment update patches', () => {
    const updates = mapMobileSocialFeedUpdates({
      position_patches: [{ ...post.position, roi_basis: roiBasis }],
      item_patches: [
        {
          item_id: reply.id,
          version: '2',
          display_at_ms: 42,
          author: reply.author,
          attached_position: { ...post.position, roi_basis: roiBasis },
        },
      ],
      unavailable_targets: [],
      new_items_count: 0,
      update_cursor: 'Next',
      reset: true,
      viewport_revision: 0,
      request_seq: 1,
    });
    expect(updates.positionPatches[0].roiBasis?.amount?.toFixed()).toBe(
      roiBasis.amount_x18,
    );
    expect(updates.itemPatches[0].attachedPosition?.roiBasis).toEqual(
      updates.positionPatches[0].roiBasis,
    );
  });

  it('preserves a null ROI amount and source time', () => {
    expect(
      mapMobileSocialFeedRoiBasis({
        amount_x18: null,
        basis: 'unknown',
        as_of_ms: null,
        quality: 'unavailable',
      }),
    ).toEqual({
      amount: null,
      basis: 'unknown',
      asOfMs: null,
      quality: 'unavailable',
    });
  });

  it.each(['0', '-1'])(
    'preserves ROI amount %s without inventing a percentage',
    (amount) => {
      expect(
        mapMobileSocialFeedRoiBasis({
          ...roiBasis,
          amount_x18: amount,
        }).amount?.toFixed(),
      ).toBe(amount);
    },
  );

  it('preserves null funding and unavailable liquidation metrics in updates', () => {
    const patch = mapMobileSocialFeedPositionPatch({
      ...post.position,
      current_position: {
        ...history.position,
        funding_pnl_x18: null,
        funding_quality: 'unavailable',
        funding_as_of_ms: null,
        estimated_liquidation_price_x18: null,
        liquidation_price_quality: 'unavailable',
        liquidation_price_as_of_ms: null,
      },
    });
    expect(patch.currentPosition).toMatchObject({
      fundingPnl: null,
      fundingQuality: 'unavailable',
      fundingAsOfMs: null,
      estimatedLiquidationPrice: null,
      liquidationPriceQuality: 'unavailable',
      liquidationPriceAsOfMs: null,
    });
  });

  it('keeps execution, Oracle, and realized PnL independently nullable and precise', () => {
    const entry = history.timeline[0];
    if (entry.kind !== 'action') throw new Error('Expected history action');
    const mapped = mapMobileSocialFeedPositionAction({
      ...entry.action,
      action: 'liquidated',
      executed_quantity_x18: '1234567890123456789012345',
      executed_notional_x18: null,
      average_price_x18: '2500123456789012345678',
      entry_price_before_x18: null,
      liquidation_oracle_price_x18: null,
      liquidation_notional_x18: null,
      realized_pnl_delta_x18: '-9007199254740993000001',
    });
    expect(mapped.executedQuantity.toFixed()).toBe('1234567890123456789012345');
    expect(mapped.executedNotional).toBeNull();
    expect(mapped.averagePrice?.toFixed()).toBe('2500.123456789012345678');
    expect(mapped.entryPriceBefore).toBeNull();
    expect(mapped.liquidationOraclePrice).toBeNull();
    expect(mapped.liquidationNotional).toBeNull();
    expect(mapped.realizedPnlDelta?.toFixed()).toBe('-9007199254740993000001');
  });

  it('converts candle prices but retains volume in x18 and markers with unknown prices', () => {
    const mapped = mapMobileSocialFeedPositionChart({
      candles: [
        {
          timestamp_ms: 42,
          open_x18: '1000000000000000000',
          high_x18: '2000000000000000000',
          low_x18: '500000000000000000',
          close_x18: '1500000000000000000',
          volume_x18: '1234567890123456789012345',
        },
      ],
      action_markers: [
        {
          action_id: post.id,
          timestamp_ms: 42,
          price_x18: null,
          action: 'liquidated',
          direction: 'long',
          price_basis: 'liquidation_oracle',
        },
      ],
      estimated_liquidation_line: null,
      next_before_ms: null,
      as_of_ms: 42,
      data_quality: 'partial',
    });
    expect(mapped.candles[0].open.toFixed()).toBe('1');
    expect(mapped.candles[0].high.toFixed()).toBe('2');
    expect(mapped.candles[0].low.toFixed()).toBe('0.5');
    expect(mapped.candles[0].close.toFixed()).toBe('1.5');
    expect(mapped.candles[0].volume.toFixed()).toBe(
      '1234567890123456789012345',
    );
    expect(mapped.actionMarkers[0].price).toBeNull();
    expect(mapped.actionMarkers[0].priceBasis).toBe('liquidation_oracle');
    expect(mapped.estimatedLiquidationLine).toBeNull();
  });

  it('maps comment cursors and anchor without inventing an observation timestamp', () => {
    const result = mapMobileSocialFeedCommentsPage({
      comments: [{ ...reply, replies: [] }],
      next_cursor: 'NextOpaque',
      previous_cursor: 'PreviousOpaque',
      total_count: 8,
      top_level_count: 3,
      anchor_reply_id: reply.id,
      read_session: history.read_session,
    });
    expect(result.nextCursor).toBe('NextOpaque');
    expect(result.previousCursor).toBe('PreviousOpaque');
    expect(result.anchorReplyId).toBe(reply.id);
    expect(result.topLevelCount).toBe(3);
    expect(result).not.toHaveProperty('asOfMs');
  });

  it('maps presence lease metadata without assuming an as_of_ms field', () => {
    const result = mapMobileSocialFeedPresence({
      watcher_count: 1,
      watcher_preview: [reply.author],
      heartbeat_interval_seconds: 15,
      expires_in_seconds: 45,
    });
    expect(result.watcherCount).toBe(1);
    expect(result.watcherPreview[0].traderBadge).toBeNull();
    expect(result.heartbeatIntervalSeconds).toBe(15);
    expect(result.expiresInSeconds).toBe(45);
    expect(result).not.toHaveProperty('asOfMs');
  });

  it('preserves complete flat comment groups, descendant parents, counts, and an anchor at any depth', () => {
    const child = {
      ...reply,
      id: '44444444-4444-4444-8444-444444444444',
      reply_to_item_id: reply.id,
      reply_to_author: reply.author,
    };
    const grandchild = {
      ...child,
      id: '55555555-5555-4555-8555-555555555555',
      reply_to_item_id: child.id,
      images: [{ url: 'https://example.com/reply.png' }],
    };
    const mapped = mapMobileSocialFeedCommentsPage({
      comments: [
        {
          ...reply,
          reply_to_item_id: undefined,
          reply_to_author: null,
          replies: [child, grandchild],
        },
        { ...reply, id: '66666666-6666-4666-8666-666666666666', replies: [] },
      ],
      total_count: 12,
      top_level_count: 5,
      next_cursor: 'NextGroup',
      previous_cursor: 'PreviousGroup',
      anchor_reply_id: grandchild.id,
      read_session: history.read_session,
    });
    expect(mapped.comments.map((group) => group.id)).toEqual([
      reply.id,
      '66666666-6666-4666-8666-666666666666',
    ]);
    expect(mapped.comments[0]).not.toHaveProperty('replyToItemId');
    if (mapped.comments[0].kind !== 'reply')
      throw new Error('Expected ordinary reply group');
    expect(mapped.comments[0].replyToAuthor).toBeNull();
    expect(mapped.comments[0].replies.map((item) => item.id)).toEqual([
      child.id,
      grandchild.id,
    ]);
    expect(
      mapped.comments[0].replies.map((item) => item.replyToItemId),
    ).toEqual([reply.id, child.id]);
    expect(mapped.comments[0].replies[1].images).toEqual(grandchild.images);
    expect(mapped.comments[0].replies[1].replyToAuthor?.displayName).toBe(
      reply.author.display_name,
    );
    expect(mapped.comments[0].replies[1].interaction.viewCount).toBe(
      reply.interaction.view_count,
    );
    expect(mapped.comments[0].replies[0]).not.toHaveProperty('replies');
    expect(mapped.comments[1].replies).toEqual([]);
    expect(mapped).toMatchObject({
      totalCount: 12,
      topLevelCount: 5,
      nextCursor: 'NextGroup',
      previousCursor: 'PreviousGroup',
      anchorReplyId: grandchild.id,
    });
  });

  it('preserves an empty comment window with continuation and whole-thread counts', () => {
    const mapped = mapMobileSocialFeedCommentsPage({
      comments: [],
      total_count: 8,
      top_level_count: 3,
      next_cursor: 'NextGroup',
      previous_cursor: null,
      anchor_reply_id: null,
      read_session: history.read_session,
    });
    expect(mapped.comments).toEqual([]);
    expect(mapped).toMatchObject({
      totalCount: 8,
      topLevelCount: 3,
      nextCursor: 'NextGroup',
    });
  });

  it('keeps mention labels and code-point offsets intact', () => {
    const result = mapMobileSocialFeedMentionToServer({
      subaccount: {
        subaccountOwner: '0x1111111111111111111111111111111111111111',
        subaccountName: 'default',
      },
      start: 2,
      end: 8,
      label: '@Alice',
    });
    expect(result).toMatchObject({ start: 2, end: 8, label: '@Alice' });
    expect(result.subaccount).toMatch(/^0x[0-9a-f]{64}$/);
  });
});

describe('[mobile-client]: public Tip mapping', () => {
  describe('content preview fields', () => {
    const largeTotalX18 = '900719925474099312345678901';

    it.each([
      {
        label: 'omitted',
        fields: {},
        canTip: undefined,
        total: undefined,
      },
      {
        label: 'disabled with a zero total',
        fields: {
          capabilities: { ...post.capabilities, can_tip: false },
          public_tip_total_x18: '0',
        },
        canTip: false,
        total: '0',
      },
      {
        label: 'enabled with an exact large x18 total',
        fields: {
          capabilities: { ...post.capabilities, can_tip: true },
          public_tip_total_x18: largeTotalX18,
        },
        canTip: true,
        total: largeTotalX18,
      },
      {
        label: 'a total without a Tip capability',
        fields: { public_tip_total_x18: '0' },
        canTip: undefined,
        total: '0',
      },
      {
        label: 'an enabled Tip capability without a total',
        fields: { capabilities: { ...post.capabilities, can_tip: true } },
        canTip: true,
        total: undefined,
      },
    ])(
      'preserves $label fields in lists and details',
      ({ fields, canTip, total }) => {
        const serverPost = { ...post, ...fields };
        const serverCard = {
          ...serverPost,
          kind: 'trade_card',
          action: 'opened',
        } as const;
        const items = [serverPost, serverCard];
        const page = mapMobileSocialFeedPage({
          items,
          next_cursor: null,
          watermark: 'Watermark',
          read_session: history.read_session,
        });
        const mappedItems = [
          ...page.items,
          ...items.map(
            (item) =>
              mapMobileSocialFeedItemResponse({
                item,
                read_session: history.read_session,
              }).item,
          ),
        ];

        for (const item of mappedItems) {
          if (item.kind !== 'post' && item.kind !== 'trade_card') {
            throw new Error('Expected a post or trade card');
          }
          expect(Object.hasOwn(item.capabilities, 'canTip')).toBe(
            canTip !== undefined,
          );
          expect(item.capabilities.canTip).toBe(canTip);
          expect(Object.hasOwn(item, 'publicTipTotal')).toBe(
            total !== undefined,
          );
          if (total !== undefined) {
            expect(BigNumber.isBigNumber(item.publicTipTotal)).toBe(true);
            expect(item.publicTipTotal?.toFixed()).toBe(total);
          }
        }
      },
    );

    it('preserves missing capabilities and explicit Tip fields through updates', () => {
      const base = {
        item_id: post.id,
        author: post.author,
        version: '2',
        display_at_ms: post.display_at_ms,
      };
      const updates = mapMobileSocialFeedUpdates({
        item_patches: [
          base,
          { ...base, capabilities: post.capabilities },
          {
            ...base,
            capabilities: { ...post.capabilities, can_tip: false },
            public_tip_total_x18: '0',
          },
          {
            ...base,
            capabilities: { ...post.capabilities, can_tip: true },
            public_tip_total_x18: largeTotalX18,
          },
        ],
        position_patches: [],
        unavailable_targets: [],
        new_items_count: 0,
        update_cursor: 'Next',
        reset: true,
        viewport_revision: 0,
        request_seq: 1,
      });
      const [omitted, capabilitiesOnly, disabled, enabled] =
        updates.itemPatches;

      expect(omitted).not.toHaveProperty('capabilities');
      expect(omitted).not.toHaveProperty('publicTipTotal');
      expect(capabilitiesOnly.capabilities).toEqual({
        canLike: true,
        canComment: true,
        canRecordView: true,
      });
      expect(capabilitiesOnly.capabilities).not.toHaveProperty('canTip');
      expect(capabilitiesOnly).not.toHaveProperty('publicTipTotal');
      expect(disabled.capabilities).toHaveProperty('canTip', false);
      expect(disabled.publicTipTotal?.toFixed()).toBe('0');
      expect(enabled.capabilities).toHaveProperty('canTip', true);
      expect(enabled.publicTipTotal?.toFixed()).toBe(largeTotalX18);
    });
  });

  describe('mapMobileSocialFeedTip', () => {
    it('retains exact x18 amounts, payment identity, and nullable profile and origin fields', () => {
      const server = makePublicTip();
      const original = JSON.stringify(server);
      const mapped = mapMobileSocialFeedTip(server);

      expect(mapped.netAmount.toFixed()).toBe(server.net_amount_x18);
      expect(mapped.tipId).toBe(server.tip_id);
      expect(mapped.id).toBe(server.id);
      expect(mapped.tipId).not.toBe(mapped.id);
      expect(subaccountToHex(mapped.sender.subaccount)).toBe(
        server.sender.subaccount,
      );
      expect(subaccountToHex(mapped.recipient.subaccount)).toBe(
        server.recipient.subaccount,
      );
      expect(mapped).toMatchObject({
        kind: 'tip',
        hasAnalysis: false,
        drawing: null,
        market: null,
        author: { subaccount: server.author.subaccount, displayName: 'Alice' },
        createdAtMs: server.created_at_ms,
        displayAtMs: server.display_at_ms,
        version: server.version,
        capabilities: { canLike: true, canComment: true, canTip: false },
        sender: { displayName: null, avatarUrl: null },
        recipient: { displayName: 'Bob', avatarUrl: null },
        productId: 0,
        visibility: 'public',
        note: null,
        backgroundId: 'tip-16',
        backgroundVersion: 'v1',
        originPostId: null,
        originAvailability: null,
        original: null,
        submittedAtMs: server.submitted_at_ms,
        creditedAtMs: server.credited_at_ms,
        interaction: { likedByMe: null },
        commentPreview: { items: [], totalCount: 0, nextCursor: null },
      });
      expect(mapped).not.toHaveProperty('position');
      expect(mapMobileSocialFeedItem(server)).toEqual(mapped);
      expect(JSON.stringify(server)).toBe(original);
    });

    it('maps a readable origin and marketless reply previews without changing their order', () => {
      const tip = makePublicTip({ created_at_ms: 1791072210000 });
      const first = makeTipReply(tip);
      const second = makeTipReply(tip, {
        id: '77777777-7777-4777-8777-777777777777',
        reply_to_item_id: first.id,
        reply_to_author: first.author,
      });
      const server: MobileServerSocialFeedTip = {
        ...tip,
        note: 'Thanks for sharing 💸',
        origin_post_id: post.id,
        origin_availability: 'available',
        original: { ...reply.original, id: post.id },
        comment_preview: {
          items: [second, first],
          total_count: 12,
          next_cursor: 'OpaquePreviewCursor',
        },
      };
      const mapped = mapMobileSocialFeedTip(server);

      expect(mapped.note).toBe(server.note);
      expect(mapped.originPostId).toBe(post.id);
      expect(mapped.originAvailability).toBe('available');
      expect(mapped.original?.id).toBe(post.id);
      expect(mapped.original?.createdAtMs).toBe(post.created_at_ms);
      expect(mapped.original?.position?.notional.toFixed()).toBe(
        '10200000000000000000000',
      );
      expect(mapped.commentPreview.items.map((item) => item.id)).toEqual([
        second.id,
        first.id,
      ]);
      expect(mapped.commentPreview).toMatchObject({
        totalCount: 12,
        nextCursor: 'OpaquePreviewCursor',
      });
      for (const item of mapped.commentPreview.items) {
        expect(item.market).toBeNull();
        expect(item.rootItemId).toBe(tip.id);
        expect(item.original).toMatchObject({
          id: tip.id,
          createdAtMs: tip.created_at_ms,
          textExcerpt: 'Thank you 🙌',
          position: null,
        });
        expect(item.attachedPosition).toBeNull();
      }
      expect(mapped.commentPreview.items[0].replyToItemId).toBe(first.id);
      expect(mapped.commentPreview.items[1]).not.toHaveProperty(
        'replyToItemId',
      );
    });

    it('keeps an unreadable origin reference independently of its absent summary', () => {
      const mapped = mapMobileSocialFeedTip(
        makePublicTip({
          origin_post_id: post.id,
          origin_availability: 'unavailable',
          original: null,
        }),
      );
      expect(mapped.originPostId).toBe(post.id);
      expect(mapped.originAvailability).toBe('unavailable');
      expect(mapped.original).toBeNull();
    });
  });

  describe('mapMobileSocialFeedThreadGroup', () => {
    it('keeps a Tip and its flat descendants together without adding a wrapper', () => {
      const tip = makePublicTip();
      const child = makeTipReply(tip);
      const descendant = makeTipReply(tip, {
        id: '77777777-7777-4777-8777-777777777777',
        reply_to_item_id: child.id,
      });
      const mapped = mapMobileSocialFeedThreadGroup({
        ...tip,
        replies: [descendant, child],
      });
      if (mapped.kind !== 'tip') throw new Error('Expected public Tip group');

      expect(mapped.tipId).toBe(tip.tip_id);
      expect(mapped.netAmount.toFixed()).toBe(tip.net_amount_x18);
      expect(mapped.replies.map((item) => item.id)).toEqual([
        descendant.id,
        child.id,
      ]);
      expect(mapped.replies[0].replyToItemId).toBe(child.id);
      expect(mapped.replies.every((item) => item.market === null)).toBe(true);
      expect(mapped).not.toHaveProperty('item');
      expect(mapped).not.toHaveProperty('tip');
      for (const item of mapped.replies)
        expect(item).not.toHaveProperty('replies');
    });

    it.each<{
      name: string;
      wire: { anchor_tip_item_id?: string | null };
      expected: string | null | undefined;
    }>([
      { name: 'legacy omission', wire: {}, expected: undefined },
      {
        name: 'no Tip anchor',
        wire: { anchor_tip_item_id: null },
        expected: null,
      },
      {
        name: 'public Tip anchor',
        wire: { anchor_tip_item_id: '55555555-5555-4555-8555-555555555555' },
        expected: '55555555-5555-4555-8555-555555555555',
      },
    ])(
      'preserves $name and whole-snapshot mixed-thread metadata',
      ({ wire, expected }) => {
        const tip = makePublicTip();
        const mapped = mapMobileSocialFeedCommentsPage({
          comments: [
            { ...tip, replies: [makeTipReply(tip)] },
            { ...reply, replies: [] },
          ],
          total_count: 18,
          top_level_count: 7,
          next_cursor: 'NextGroup',
          previous_cursor: 'PreviousGroup',
          anchor_reply_id: null,
          read_session: history.read_session,
          ...wire,
        });

        expect(mapped.comments.map((group) => group.kind)).toEqual([
          'tip',
          'reply',
        ]);
        expect(mapped.totalCount).toBe(18);
        expect(mapped.topLevelCount).toBe(7);
        expect(mapped.nextCursor).toBe('NextGroup');
        expect(mapped.previousCursor).toBe('PreviousGroup');
        expect(mapped.anchorReplyId).toBeNull();
        expect(mapped.anchorTipItemId).toBe(expected);
        expect(Object.hasOwn(mapped, 'anchorTipItemId')).toBe(
          expected !== undefined,
        );
      },
    );
  });

  describe('mapMobileSocialFeedItemPatch', () => {
    const base: MobileServerSocialFeedItemPatch = {
      item_id: '55555555-5555-4555-8555-555555555555',
      author: post.author,
      version: '8',
      display_at_ms: 1791072200000,
    };

    it('preserves omission separately from nullable origin clears and zero totals', () => {
      const omitted = mapMobileSocialFeedItemPatch(base);
      for (const field of [
        'sender',
        'recipient',
        'originPostId',
        'originAvailability',
        'original',
        'publicTipTotal',
      ])
        expect(omitted).not.toHaveProperty(field);

      const cleared = mapMobileSocialFeedItemPatch({
        ...base,
        origin_post_id: null,
        origin_availability: null,
        original: null,
        public_tip_total_x18: '0',
      });
      expect(cleared).toHaveProperty('originPostId', null);
      expect(cleared).toHaveProperty('originAvailability', null);
      expect(cleared).toHaveProperty('original', null);
      expect(cleared.publicTipTotal?.toFixed()).toBe('0');
    });

    it('maps mutable Tip profiles and summaries without introducing payment identifiers or amounts', () => {
      const tip = makePublicTip();
      const source = {
        ...tip,
        ...base,
        origin_post_id: post.id,
        origin_availability: 'available' as const,
        original: reply.original,
        public_tip_total_x18: '900719925474099312345678901',
      };
      const snapshot = JSON.stringify(source);
      const mapped = mapMobileSocialFeedItemPatch(source);

      expect(mapped.itemId).toBe(tip.id);
      expect(mapped.publicTipTotal?.toFixed()).toBe(
        source.public_tip_total_x18,
      );
      expect(mapped.sender).toMatchObject({
        displayName: null,
        avatarUrl: null,
      });
      expect(mapped.recipient?.displayName).toBe('Bob');
      if (mapped.sender === undefined || mapped.recipient === undefined) {
        throw new Error('Expected both Tip participants');
      }
      expect(subaccountToHex(mapped.sender.subaccount)).toBe(
        source.sender.subaccount,
      );
      expect(subaccountToHex(mapped.recipient.subaccount)).toBe(
        source.recipient.subaccount,
      );
      expect(mapped.originPostId).toBe(post.id);
      expect(mapped.originAvailability).toBe('available');
      expect(mapped.original?.id).toBe(source.original.id);
      expect(mapped.original?.createdAtMs).toBe(source.original.created_at_ms);
      expect(mapped.original?.position?.notional.toFixed()).toBe(
        '10200000000000000000000',
      );
      for (const field of [
        'id',
        'tipId',
        'netAmount',
        'productId',
        'backgroundId',
        'submittedAtMs',
        'creditedAtMs',
      ])
        expect(mapped).not.toHaveProperty(field);
      expect(JSON.stringify(source)).toBe(snapshot);
    });
  });
});

describe('[mobile-client]: Tip and Feed notification payload mapping', () => {
  const tip = makePublicTip();
  const cases: {
    typeId: MobileNotificationTypeId;
    wireRoute: MobileServerNotificationRoute;
    clientRoute: MobileNotificationRoute;
  }[] = [
    {
      typeId: 'tip_received',
      wireRoute: { name: 'tip', tip_id: tip.tip_id },
      clientRoute: { name: 'tip', tipId: tip.tip_id },
    },
    {
      typeId: 'tip_liked',
      wireRoute: {
        name: 'tip_thread',
        tip_id: tip.tip_id,
        feed_item_id: tip.id,
        origin_post_id: null,
        reply_item_id: null,
      },
      clientRoute: {
        name: 'tip_thread',
        tipId: tip.tip_id,
        feedItemId: tip.id,
        originPostId: null,
        replyItemId: null,
      },
    },
    {
      typeId: 'tip_replied',
      wireRoute: {
        name: 'tip_thread',
        tip_id: tip.tip_id,
        feed_item_id: tip.id,
        origin_post_id: post.id,
        reply_item_id: reply.id,
      },
      clientRoute: {
        name: 'tip_thread',
        tipId: tip.tip_id,
        feedItemId: tip.id,
        originPostId: post.id,
        replyItemId: reply.id,
      },
    },
    {
      typeId: 'feed_liked',
      wireRoute: {
        name: 'feed_thread',
        root_item_id: post.id,
        reply_item_id: null,
      },
      clientRoute: {
        name: 'feed_thread',
        rootItemId: post.id,
        replyItemId: null,
      },
    },
    {
      typeId: 'feed_liked',
      wireRoute: {
        name: 'tip_thread',
        tip_id: tip.tip_id,
        feed_item_id: tip.id,
        origin_post_id: null,
        reply_item_id: reply.id,
      },
      clientRoute: {
        name: 'tip_thread',
        tipId: tip.tip_id,
        feedItemId: tip.id,
        originPostId: null,
        replyItemId: reply.id,
      },
    },
    {
      typeId: 'feed_replied',
      wireRoute: {
        name: 'feed_thread',
        root_item_id: post.id,
        reply_item_id: reply.id,
      },
      clientRoute: {
        name: 'feed_thread',
        rootItemId: post.id,
        replyItemId: reply.id,
      },
    },
  ];

  it.each(cases)(
    'preserves $typeId text and its $wireRoute.name destination',
    ({ typeId, wireRoute, clientRoute }) => {
      const source: MobileServerNotificationPayloadV2 = {
        payload_version: 2,
        notification_id: '99999999-9999-4999-8999-999999999999',
        recipient_wallet: '0x1111111111111111111111111111111111111111',
        type_id: typeId,
        template_version: 1,
        title: 'Alice sent you a Tip 💸',
        body: '已到账 5 USDT0\nTap to open.',
        route: wireRoute,
      };
      const snapshot = JSON.stringify(source);
      expect(mapMobileNotificationPayloadV2(source)).toEqual({
        payloadVersion: 2,
        notificationId: source.notification_id,
        recipientWallet: source.recipient_wallet,
        typeId,
        templateVersion: 1,
        title: source.title,
        body: source.body,
        route: clientRoute,
      });
      expect(JSON.stringify(source)).toBe(snapshot);
    },
  );

  it.each<Pick<MobileServerNotificationPayloadV2, 'title' | 'body'>>([
    {},
    { title: undefined, body: undefined },
    { title: '', body: '' },
    { title: 'Only a title' },
    { body: 'Only a body' },
  ])(
    'preserves optional legacy text without inventing absent fields: %j',
    (text) => {
      const mapped = mapMobileNotificationPayloadV2({
        payload_version: 2,
        notification_id: '99999999-9999-4999-8999-999999999999',
        recipient_wallet: '0x1111111111111111111111111111111111111111',
        type_id: 'new_follower',
        template_version: 1,
        route: { name: 'portfolio' },
        ...text,
      });
      expect(mapped.title).toBe(text.title);
      expect(mapped.body).toBe(text.body);
      expect(Object.hasOwn(mapped, 'title')).toBe(text.title !== undefined);
      expect(Object.hasOwn(mapped, 'body')).toBe(text.body !== undefined);
      expect(mapped.route).toEqual({ name: 'portfolio' });
    },
  );
});

describe('[mobile-client]: position feed changes', () => {
  it('keeps an unnamed owner even when no timeline content is available', () => {
    const mapped = mapMobileSocialFeedPositionHistory({
      ...history,
      owner: {
        ...post.author,
        username: null,
        display_name: null,
        avatar_url: null,
        is_following: null,
      },
      timeline: [],
      summary: { action_count: 0, take_count: 0 },
    });
    expect(mapped.owner).toEqual({
      subaccount: post.author.subaccount,
      username: null,
      displayName: null,
      avatarUrl: null,
      isFollowing: null,
      traderBadge: null,
      tradingStyle: null,
      traderDataStatus: 'unavailable',
    });
    expect(mapped.timeline).toEqual([]);
    expect(mapped.summary).toEqual({ actionCount: 0, takeCount: 0 });
  });

  it('maps recent actions without manufacturing related takes or complete-history counts', () => {
    const entry = history.timeline[0];
    if (entry.kind !== 'action') throw new Error('Expected action fixture');
    const mapped = mapMobileSocialFeedPositionHistory({
      ...history,
      timeline: [{ ...entry, related_take: null }],
      next_cursor: null,
      summary: { action_count: 1, take_count: 0 },
    });
    expect(mapped.timeline[0].kind).toBe('action');
    if (mapped.timeline[0].kind !== 'action') {
      throw new Error('Expected mapped action');
    }
    expect(mapped.timeline[0].relatedTake).toBeNull();
    expect(mapped.timeline[0].relatedItemId).toBe(entry.related_item_id);
    expect(mapped.timeline[0].action.executedQuantity.toFixed()).toBe(
      entry.action.executed_quantity_x18,
    );
    expect(mapped.owner.subaccount).toBe(post.author.subaccount);
    expect(mapped.summary).toEqual({ actionCount: 1, takeCount: 0 });
    expect(mapped.nextCursor).toBeNull();
  });

  function thoughtsPage(): MobileServerSocialFeedPositionThoughtsResponse {
    return {
      items: [
        {
          ...post,
          has_analysis: true,
          drawing: { data: false, created_at_ms: 20, updated_at_ms: 40 },
        },
        {
          ...post,
          id: '77777777-7777-4777-8777-777777777777',
          kind: 'trade_card',
          action: 'opened',
          display_at_ms: post.display_at_ms + 100,
          has_analysis: true,
          drawing: {
            data: { lines: [] },
            created_at_ms: 10,
            updated_at_ms: 50,
          },
        },
      ],
      next_cursor: 'Continue',
      read_session: { ...history.read_session, mode: 'position' },
    };
  }

  it('preserves thoughts order and complete parsed drawings independently of display/update time', () => {
    const server = thoughtsPage();
    const mapped = mapMobileSocialFeedPositionThoughts(server);
    expect(mapped.items.map((item) => item.id)).toEqual(
      server.items.map((item) => item.id),
    );
    expect(mapped.items[0].drawing).toEqual({
      data: false,
      createdAtMs: 20,
      updatedAtMs: 40,
    });
    expect(mapped.items[1].drawing.data).toEqual({ lines: [] });
    expect(mapped.items[1].kind).toBe('trade_card');
    expect(mapped.items[1].position.quantity.toFixed()).toBe(
      post.position.quantity_x18,
    );
    expect(mapped.nextCursor).toBe('Continue');
    expect(mapped.readSession.mode).toBe('position');
  });

  it.each([null, 'Continue'])(
    'preserves empty thought pages with cursor %s',
    (cursor) => {
      const mapped = mapMobileSocialFeedPositionThoughts({
        ...thoughtsPage(),
        items: [],
        next_cursor: cursor,
      });
      expect(mapped.items).toEqual([]);
      expect(mapped.nextCursor).toBe(cursor);
    },
  );

  it('maps mixed uploaded/external images in posts and replies without inventing metadata', () => {
    const images = [
      {
        image_id: '66666666-6666-4666-8666-666666666666',
        url: '/v1/mobile/feed/images/test/standard',
        width: 1024,
        height: 512,
        content_type: 'image/png' as const,
        byte_size: 100,
        thumbnail: {
          url: '/v1/mobile/feed/images/test/thumbnail',
          width: 512,
          height: 256,
        },
      },
      { url: 'https://example.com/first.png', width: 165, height: 231 },
      { url: 'https://example.com/second.png' },
    ];
    for (const item of [post, reply]) {
      const mapped = mapMobileSocialFeedItem({ ...item, images });
      if (mapped.kind === 'trade_row' || mapped.kind === 'tip')
        throw new Error('Expected authored content');
      expect(mapped.images[0]).toMatchObject({
        imageId: images[0].image_id,
        thumbnail: { width: 512 },
      });
      expect(mapped.images.slice(1)).toStrictEqual(images.slice(1));
      expect(mapped.images[2]).not.toHaveProperty('width');
      expect(mapped.images[2]).not.toHaveProperty('height');
      expect(
        mapped.images
          .filter(isMobileSocialFeedUploadedImage)
          .map((image) => image.imageId),
      ).toEqual([images[0].image_id]);
    }
  });

  it('preserves external image dimensions in previews, comments, history, and thoughts', () => {
    const images = [
      { url: 'https://example.com/known.webp', width: 165, height: 231 },
      { url: 'https://example.com/unknown.gif' },
    ];
    const serverReply = { ...reply, images };
    const serverPost = {
      ...post,
      images,
      comment_preview: { ...post.comment_preview, items: [serverReply] },
    };
    const expectedContent = {
      images,
      commentPreview: { items: [{ images }] },
    };
    expect(
      mapMobileSocialFeedItemResponse({
        item: serverPost,
        read_session: history.read_session,
      }).item,
    ).toMatchObject(expectedContent);
    expect(
      mapMobileSocialFeedPage({
        items: [serverPost],
        next_cursor: null,
        watermark: 'Watermark',
        read_session: history.read_session,
      }).items,
    ).toMatchObject([expectedContent]);
    expect(
      mapMobileSocialFeedCommentsPage({
        comments: [{ ...serverReply, replies: [serverReply] }],
        total_count: 2,
        top_level_count: 1,
        next_cursor: null,
        previous_cursor: null,
        anchor_reply_id: null,
        read_session: history.read_session,
      }).comments,
    ).toMatchObject([{ images, replies: [{ images }] }]);
    const entry = history.timeline[0];
    if (entry.kind !== 'action' || entry.related_take === null)
      throw new Error('Expected action fixture with a related take');
    expect(
      mapMobileSocialFeedPositionHistory({
        ...history,
        timeline: [
          { kind: 'take', item: serverPost },
          {
            ...entry,
            related_take: {
              ...entry.related_take,
              ...serverPost,
              kind: 'trade_card',
            },
          },
        ],
      }).timeline,
    ).toMatchObject([
      { kind: 'take', item: expectedContent },
      { kind: 'action', relatedTake: expectedContent },
    ]);
    const thoughts = thoughtsPage();
    expect(
      mapMobileSocialFeedPositionThoughts({
        ...thoughts,
        items: thoughts.items.map((item) => ({
          ...item,
          images,
          comment_preview: serverPost.comment_preview,
        })),
      }).items,
    ).toMatchObject([expectedContent, expectedContent]);
  });
});

describe('[mobile-client]: position and image transport', () => {
  function clientWithResponse(data: Record<string, unknown>) {
    const client = new MobileClient({
      url: 'https://mobile.example/v1/mobile',
    });
    const requests: Record<string, unknown>[] = [];
    client.axiosInstance.defaults.adapter = (config) => {
      requests.push(JSON.parse(String(config.data)) as Record<string, unknown>);
      expect(config.url).toBe(
        `https://mobile.example/v1/mobile/${client.opts.walletClient ? 'execute' : 'public_query'}`,
      );
      return Promise.resolve({
        data: { status: 'success', ...data },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      });
    };
    return { client, requests };
  }

  it('routes thoughts publicly, preserving continuation credentials after an empty page', async () => {
    const { client, requests } = clientWithResponse({
      items: [],
      next_cursor: 'Next',
      read_session: history.read_session,
    });
    const first = await client.getPositionThoughts({
      positionId: post.position.position_id,
      limit: 2,
    });
    await client.getPositionThoughts({
      positionId: post.position.position_id,
      limit: 2,
      sessionId: first.readSession.sessionId,
      viewerToken: first.readSession.viewerToken,
      cursor: first.nextCursor ?? undefined,
    });
    expect(requests).toEqual([
      {
        type: 'position_thoughts',
        position_id: post.position.position_id,
        limit: 2,
      },
      {
        type: 'position_thoughts',
        position_id: post.position.position_id,
        limit: 2,
        session_id: history.read_session.session_id,
        viewer_token: history.read_session.viewer_token,
        cursor: 'Next',
      },
    ]);
  });

  it('reads grouped comments through the public API and preserves paging credentials', async () => {
    const { client, requests } = clientWithResponse({
      comments: [{ ...reply, replies: [] }],
      total_count: 12,
      top_level_count: 5,
      next_cursor: 'NextGroup',
      previous_cursor: null,
      anchor_reply_id: null,
      read_session: history.read_session,
    });
    const page = await client.getFeedComments({
      rootItemId: post.id,
      limit: 1,
    });
    expect(page.comments[0].replies).toEqual([]);
    expect(page).toMatchObject({ totalCount: 12, topLevelCount: 5 });
    await client.getFeedComments({
      rootItemId: post.id,
      limit: 1,
      cursor: page.nextCursor ?? undefined,
      sessionId: page.readSession.sessionId,
      viewerToken: page.readSession.viewerToken,
    });
    expect(requests).toEqual([
      {
        type: 'feed_comments',
        root_item_id: post.id,
        include_tips: true,
        limit: 1,
      },
      {
        type: 'feed_comments',
        root_item_id: post.id,
        include_tips: true,
        limit: 1,
        cursor: 'NextGroup',
        session_id: history.read_session.session_id,
        viewer_token: history.read_session.viewer_token,
      },
    ]);
  });

  it('routes recent actions publicly without pagination fields and maps the owner', async () => {
    const { client, requests } = clientWithResponse({
      ...history,
      timeline: [],
      summary: { action_count: 0, take_count: 0 },
      next_cursor: null,
    });
    const result = await client.getPositionHistoryAll({
      positionId: post.position.position_id,
      viewerToken: 'ExistingViewer',
    });
    expect(requests).toEqual([
      {
        type: 'position_history_all',
        position_id: post.position.position_id,
        viewer_token: 'ExistingViewer',
      },
    ]);
    expect(result.owner.subaccount).toBe(post.author.subaccount);
    expect(result.timeline).toEqual([]);
  });

  it.each(['post', 'comment'] as const)(
    'preserves image URLs and optional dimensions through signed %s publication',
    async (kind) => {
      const { client, requests } = clientWithResponse(
        kind === 'post'
          ? { item: post }
          : { comment: reply, root_comment_count: 1 },
      );
      const account = privateKeyToAccount(
        '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b786907',
      );
      client.opts.walletClient = createWalletClient({
        account,
        chain: ink,
        transport: http(),
      });
      const params = {
        subaccountOwner: account.address,
        subaccountName: 'default',
        chainId: ink.id,
        verifyingAddr: '0x0000000000000000000000000000000000000001' as const,
        clientRequestId: '11111111-1111-4111-8111-111111111111',
        text: 'external images',
        mentions: [],
        imageIds: [],
        imageUrls: ['https://example.com/A.png', 'https://example.com/B.png'],
        externalImageDimensions: [{ width: 165, height: 231 }, null],
      };
      if (kind === 'post')
        await client.createFeedPost({
          ...params,
          positionId: post.position.position_id,
        });
      else await client.createFeedComment({ ...params, rootItemId: post.id });
      expect(requests[0]).toMatchObject({
        type: `create_feed_${kind}`,
        image_ids: [],
        image_urls: params.imageUrls,
        external_image_dimensions: params.externalImageDimensions,
        signature: expect.stringMatching(/^0x[0-9a-f]+$/),
      });
      expect(requests[0]).not.toHaveProperty('image_url');
      for (const publicationCase of [
        {
          clientRequestId: '22222222-2222-4222-8222-222222222222',
          externalImageDimensions: undefined,
        },
        {
          clientRequestId: '33333333-3333-4333-8333-333333333333',
          externalImageDimensions: [],
        },
      ]) {
        const publicationParams = {
          ...params,
          ...publicationCase,
          imageUrls: [],
        };
        if (kind === 'post')
          await client.createFeedPost({
            ...publicationParams,
            positionId: post.position.position_id,
          });
        else
          await client.createFeedComment({
            ...publicationParams,
            rootItemId: post.id,
          });
      }
      expect(requests[1]).toHaveProperty('image_urls', []);
      expect(requests[1]).not.toHaveProperty('external_image_dimensions');
      expect(requests[2]).toHaveProperty('image_urls', []);
      expect(requests[2]).toHaveProperty('external_image_dimensions', []);
    },
  );
});

describe('[mobile-client]: order attribution', () => {
  it('maps the reason the server omits on non-rejected digests to null', () => {
    expect(
      mapMobileAttributeOrdersResult({
        accepted: true,
        results: [
          {
            order_digest:
              '0x1111111111111111111111111111111111111111111111111111111111111111',
            status: 'accepted',
          },
          {
            order_digest:
              '0x2222222222222222222222222222222222222222222222222222222222222222',
            status: 'rejected',
            reason: 'conflict',
          },
        ],
      }),
    ).toEqual({
      isAccepted: true,
      results: [
        {
          orderDigest:
            '0x1111111111111111111111111111111111111111111111111111111111111111',
          status: 'accepted',
          reason: null,
        },
        {
          orderDigest:
            '0x2222222222222222222222222222222222222222222222222222222222222222',
          status: 'rejected',
          reason: 'conflict',
        },
      ],
    });
  });
});
