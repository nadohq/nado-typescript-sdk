import type { GetIndexerPortfolioResponse } from '@nadohq/indexer-client';
import {
  BigNumberish,
  EIP712WithdrawCollateralV2Values,
  SignatureParams,
  Subaccount,
} from '@nadohq/shared';
import BigNumber from 'bignumber.js';
import { Address, Hex } from 'viem';
import type { MobileClient } from '../MobileClient';
import {
  MobileCreatorActiveClaimStatus,
  MobileCreatorClaimStatus,
  MobileCreatorRateSource,
  MobileFeedMarginMode,
  MobileFeedTradePosition,
  MobileFeedTradePositionDirection,
  MobileNotificationCategory,
  MobileNotificationMinTradeSizeUsd,
  MobileNotificationPlatform,
  MobileNotificationPositionThreshold,
  MobileNotificationRouteName,
  MobileNotificationTypeId,
  MobileOrderAttributionRejectReason,
  MobileOrderAttributionStatus,
  MobileSocialFeedAction,
  MobileSocialFeedActionPriceBasis,
  MobileSocialFeedActionResolution,
  MobileSocialFeedActionUnavailableReason,
  MobileSocialFeedAttachmentStatus,
  MobileSocialFeedChartDataQuality,
  MobileSocialFeedChartInterval,
  MobileSocialFeedCohortStatus,
  MobileSocialFeedFundingBasis,
  MobileSocialFeedHistoryQuality,
  MobileSocialFeedLeverage,
  MobileSocialFeedLiquidationPriceQuality,
  MobileSocialFeedMarketCategory,
  MobileSocialFeedMention,
  MobileSocialFeedPnlBasis,
  MobileSocialFeedPnlMode,
  MobileSocialFeedPnlQuality,
  MobileSocialFeedPositionDisplayBasis,
  MobileSocialFeedPositionResolution,
  MobileSocialFeedPositionResolutionReason,
  MobileSocialFeedPositionSource,
  MobileSocialFeedPositionState,
  MobileSocialFeedPresenceState,
  MobileSocialFeedReadSessionMode,
  MobileSocialFeedRoiBasisQuality,
  MobileSocialFeedRoiBasisType,
  MobileSocialFeedSourceCategory,
  MobileSocialFeedSurfaceReason,
  MobileSocialFeedTradeCardAction,
  MobileSocialFeedTradeSizeChangeAction,
  MobileSocialFeedTraderBadgeCode,
  MobileSocialFeedTraderDataStatus,
  MobileSocialFeedTradingResolution,
  MobileSocialFeedTradingStyle,
  MobileSocialFeedType,
  MobileSocialFeedUnavailableTarget,
  MobileTipCollateralClassification,
  MobileTipCollateralDirection,
  MobileTipFeeBasis,
  MobileTipGatewayStatus,
  MobileTipMappingState,
  MobileTipOriginAvailability,
  MobileTipStatus,
  MobileTipVisibility,
  MobileTipsHistoryDirection,
} from './serverModelTypes';
import type { MobileServerRequestType } from './serverRequestTypes';

/**
 * Server-owned preset presented in catalogue order.
 */
export interface MobileAvatarPreset {
  /** Stable preset ID used by setAvatar. */
  id: string;
  /** Public image URL. Fall back to a generated icon if the image fails to load, e.g. after retirement. */
  avatarUrl: string;
}

/**
 * A preset or staged upload to publish. Pass null to clear an avatar.
 */
export type MobileAvatarSelection =
  | {
      /** Shared catalogue selection. */
      type: 'preset';
      /** Stable catalogue ID. */
      id: string;
    }
  | {
      /** An uploaded image awaiting publication. */
      type: 'upload';
      /** Key returned by createAvatarUpload. */
      uploadKey: string;
    };

/**
 * Upload a square JPEG or PNG (up to 4096 × 4096 pixels and `MOBILE_AVATAR_MAX_UPLOAD_BYTES` bytes)
 * using PUT, then publish uploadKey through setAvatar. Publication validates the image; a successful PUT
 * alone does not mean it is accepted.
 */
export interface MobileAvatarUpload {
  /** Staging key, bound to the requesting subaccount. */
  uploadKey: string;
  /** Short-lived signed PUT URL. */
  uploadUrl: string;
  /** Send unchanged, even for PNG: the signed Content-Type is image/jpeg. */
  headers: Record<string, string>;
  /** Upload URL lifetime in seconds from issuance, not from when the response is received. */
  expiresInSeconds: number;
}

/**
 * A subaccount's public profile, as returned by an unsigned profile lookup. Private Mode hides the account's
 * activity, not its profile, so `privateMode` is exposed here too. A subaccount with no identity row still
 * yields a profile, with `null` names and `privateMode: false`.
 *
 * The last three fields are `undefined` unless the matching {@link MobileProfilesInclude} asked for them —
 * absent means "not requested" rather than "none".
 */
export interface MobilePublicProfile extends MobileIdentitySummary {
  /** Public biography, or null when unset. */
  bio: string | null;
  privateMode: boolean;
  /**
   * Exact count at query time rather than a cached counter, including unnamed and private accounts — Private
   * Mode hides activity, not relationships. Requires the `followCounts` include.
   */
  followerCount?: number;
  followingCount?: number;
  /** Requires the `followSummary` include, and is relative to that include's `viewAs`. */
  followSummary?: MobileFollowSummary;
}

/**
 * The identity fields the backend attaches to a subaccount wherever it surfaces one alongside other data.
 * Resolved at read time, so a rename shows up on the next read without any change to the surrounding record.
 */
export interface MobileIdentitySummary {
  subaccount: Hex;
  /** Canonical, lowercased handle; when null, render a local fallback label from `subaccount`. */
  username: string | null;
  /** User-facing name as claimed; when null, render a local fallback label from `subaccount`. */
  displayName: string | null;
  /** Published avatar URL. Use a generated icon when null or when the image fails to load. */
  avatarUrl: string | null;
}

/**
 * A viewer's relationship with one Profile, plus the Followed By preview: accounts the viewer follows that
 * also follow that Profile. Every preview entry is therefore already familiar to the viewer, which is why it
 * carries no `isFollowing` of its own.
 */
export interface MobileFollowSummary {
  /** The direct `viewer -> viewed Profile` relationship. */
  isFollowing: boolean;
  /** Exact size of the two-edge intersection, independent of how many previews came back. */
  followedByCount: number;
  /**
   * Newest `preview -> viewed Profile` relationship first, with a bytes32 tie-break. Capped at
   * `MOBILE_FOLLOWED_BY_PREVIEW_LIMIT` (2) by the backend and not client-configurable.
   */
  followedBy: MobileIdentitySummary[];
}

/**
 * One row of a Followers or Following page.
 */
export interface MobileFollowListAccount {
  identity: MobileIdentitySummary;
  /**
   * Whether the `viewAs` Viewer follows this account — not the listed relationship that put it in the page.
   * The Viewer can appear in another Profile's list, and does not follow themself, so their own row is
   * `false`. `undefined` when the request named no `viewAs`, which is a missing perspective rather than a
   * known "not following".
   */
  isFollowing?: boolean;
  /** This account's own follower count. */
  followerCount: number;
}

/**
 * A page of Followers or Following. Pagination is live rather than snapshot: a Follow or Unfollow between
 * pages can move an account, so an account can appear twice or not at all across one session. Deduplicate by
 * {@link MobileIdentitySummary.subaccount} and restart from `cursor: undefined` on refresh.
 */
export interface MobileFollowListPage {
  accounts: MobileFollowListAccount[];
  /** `null` means the list is complete. */
  nextCursor: string | null;
}

/**
 * A page of profiles whose username starts with the searched prefix. Pagination is live rather than snapshot:
 * a claim or rename between pages can surface a profile twice or skip it, so deduplicate by
 * {@link MobilePublicProfile.subaccount} and restart from `cursor: undefined` on refresh.
 */
export interface MobileProfileSearchPage {
  /** Matches in ascending bytewise username order, with an exact match ahead of longer ones. */
  profiles: MobilePublicProfile[];
  /** `null` means there are no further matches. */
  nextCursor: string | null;
}

/**
 * Post-commit state of a follow or unfollow. The mutation and its count share one database transaction, so
 * these values are authoritative — apply them rather than re-reading.
 */
export interface MobileFollowMutationResult {
  isFollowing: boolean;
  /** The *target's* follower count after the mutation, not the sender's. */
  followerCount: number;
}

/**
 * Post-commit state of one target in a batch follow or unfollow. The whole batch commits in one database
 * transaction, so these values are authoritative — apply them rather than re-reading.
 */
export interface MobileFollowBatchResultItem {
  /** The requested target, as lowercase hex. */
  subaccount: Hex;
  isFollowing: boolean;
  /** The *target's* follower count after the batch, not the sender's. */
  followerCount: number;
}

/**
 * Result of a username availability check.
 */
export interface MobileUsernameAvailability {
  username: string;
  available: boolean;
}

/**
 * Margin of a feed trade. Branch on `mode` — do not infer isolated state from leverage presence:
 * `estimatedLeverage` (a rounded whole-number estimate, not exact submitted leverage) is `undefined` on
 * `cross`, and also `undefined` inside `isolated` when no estimate is available.
 */
export interface MobileFeedMargin {
  mode: MobileFeedMarginMode;
  estimatedLeverage?: number;
}

/**
 * A single feed trade: one row per order digest, enriched with the trader's current identity at read time
 * (a rename can change an already-fetched trade on the next read). Amounts are display-oriented human-unit
 * numbers — do not use them for accounting, order construction, or exact threshold decisions.
 */
export interface MobileFeedTrade extends MobileIdentitySummary {
  /** Order digest this trade is keyed by; the stable id for reconciling live pagination. */
  orderDigest: Hex;
  productId: number;
  /** Executed quantity in human units. */
  quantity: number;
  /** Trade notional in whole-dollar human units. */
  notional: number;
  /** Average execution price in human units. */
  averagePrice: number;
  margin: MobileFeedMargin;
  /** Resulting position change. `position.direction` is NOT the execution buy/sell side. */
  position: MobileFeedTradePosition;
  /** Realized PnL of the trade in human units; can be negative. */
  realizedPnl: number;
  /** Fill time as a Unix timestamp (milliseconds). */
  filledAt: number;
}

/**
 * A page of feed trades. `nextCursor` is `null` when there was no additional candidate at query time.
 * Pagination is live, not snapshot, so a later fill can move a trade between pages — deduplicate by
 * {@link MobileFeedTrade.orderDigest} and treat the merged list as a short-lived view, not an authoritative
 * cache (removals from Private Mode or blacklists are not signaled).
 */
export interface MobileFeedPage {
  trades: MobileFeedTrade[];
  nextCursor: string | null;
}

/**
 * Scope limiting a notification category preference. Scopes are part of the wire format but rejected by the
 * backend for the MVP — `scopes` must be empty.
 */
export type MobileNotificationPreferenceScope =
  | { type: 'subaccount'; subaccount: Hex }
  | { type: 'product'; productId: number };

/**
 * A per-category push notification preference.
 */
export interface MobileNotificationCategoryPreference {
  category: MobileNotificationCategory;
  enabled: boolean;
  scopes: MobileNotificationPreferenceScope[];
}

/**
 * A wallet's push notification preferences. The backend requires exactly one entry per known category and
 * `schemaVersion` of 1.
 */
export interface MobileNotificationPreferences {
  /** Only `1` is accepted by the backend for the MVP. */
  schemaVersion: 1;
  categories: MobileNotificationCategoryPreference[];
}

/**
 * The wallet an Expo push token is currently registered to, alongside the redacted metadata of the device
 * that registered it.
 */
export interface MobileRegisteredWallet {
  /** Address of the wallet that owns the token's active registration. */
  wallet: Hex;
  /** Push platform the device registered under. */
  platform: MobileNotificationPlatform;
  /** BCP-47 locale tag reported at registration, or `null` if none was provided. */
  locale: string | null;
  /** App version string reported at registration, or `null` if none was provided. */
  appVersion: string | null;
  /**
   * First 8 hex chars of `keccak256` over the bracket-stripped Expo token — a stable, non-reversible
   * identifier for the device's push token. The raw token is never returned by the backend.
   */
  tokenFingerprintPrefix: string;
  /**
   * Unix timestamp (milliseconds) of the device's last registration refresh.
   */
  lastSeenAt: number;
}

/** Device capabilities declared when registering a v2 device. */
export interface MobileNotificationCapabilities {
  /** Registration accepts only the v2 protocol. */
  payloadVersions: [2];
  /** Notification types the device can handle. */
  typeIds: MobileNotificationTypeId[];
  /** Supported named navigation destinations. */
  routes: MobileNotificationRouteName[];
}

/** Latest device generation and saved capabilities, including legacy registrations. */
export interface MobileNotificationRegistrationV2 {
  /** Opaque generation string; do not convert to a JavaScript number. */
  registrationGeneration: string;
  /** Legacy registrations have empty type and route lists. */
  capabilities: {
    /** The single saved protocol version. */
    payloadVersions: [1] | [2];
    /** Supported notification types. */
    typeIds: MobileNotificationTypeId[];
    /** Supported navigation destinations. */
    routes: MobileNotificationRouteName[];
  };
}

/** Wallet-level notification settings; the original nine fields are required on replacement. */
export interface MobileNotificationSettings {
  /** Own position milestones and the initial weekly digest. */
  myPositions: boolean;
  /** Unique milestone thresholds; the minimum selects the starting tier. */
  positionThresholds: MobileNotificationPositionThreshold[];
  /** Combined order fill/update switch; does not control liquidation notifications. */
  myOrders: boolean;
  /** Ordinary followed-trader notifications; enabled bells override this switch. */
  followingTrades: boolean;
  /** Notifications about posts by followed traders. */
  followingPosts: boolean;
  /** Minimum trade size for trade notifications, in whole USD. */
  minTradeSizeUsd: MobileNotificationMinTradeSizeUsd;
  /** New followers and follow-backs. */
  newFollowers: boolean;
  /** Maps to the legacy announcement preference. */
  announcements: boolean;
  /** Opt-in trader streak and account drama discovery notifications. */
  discovery: boolean;
  /**
   * Like/reply preference when provided. Omit on v2 writes to preserve the saved value;
   * the server defaults an unset preference to true.
   */
  likesAndReplies?: boolean;
  /**
   * Push notifications when this wallet earns a share of an attributed trade (`post_trade`).
   * Defaults to true on supporting servers. Omit on writes to preserve the saved value.
   */
  creatorEarnings?: boolean;
}

/** Versioned settings document returned by v2 reads and writes. */
export interface MobileNotificationSettingsV2 {
  /** Settings schema version. */
  schemaVersion: 2;
  /** Settings revision, independent of subscription revisions. */
  revision: number;
  /** Full saved settings. */
  settings: MobileNotificationSettings;
}

/** Wallet market subscriptions and the signing Identity's enabled trader bells. */
export interface MobileNotificationSubscriptions {
  /** Wallet-level subscription revision; refresh after every mutation. */
  revision: number;
  /** Whether the one-time local favorites import has completed. */
  favoritesImported: boolean;
  /** Subscribed market IDs in ascending order. */
  marketIds: number[];
  /** Followed subaccounts with enabled bells, encoded as bytes32. */
  traderBells: Hex[];
}

/** Exactly one revision-guarded subscription operation; the SDK fills unused wire fields with null. */
export type MobileNotificationSubscriptionsUpdate = {
  /** Latest subscription revision, not the settings revision. */
  expectedRevision: number;
} & (
  | {
      /** Set a bell; enabling requires an existing follow relationship. */
      traderBell: {
        /** Target non-isolated subaccount belonging to another wallet. */
        subaccount: Subaccount;
        /** Desired bell state. */
        enabled: boolean;
      };
      /** Cannot be combined with a trader bell operation. */
      market?: never;
      /** Cannot be combined with a trader bell operation. */
      importMarkets?: never;
    }
  | {
      /** Subscribe or unsubscribe one known market. */
      market: {
        /** Positive product ID. */
        productId: number;
        /** Desired subscription state. */
        subscribed: boolean;
      };
      /** Cannot be combined with a market operation. */
      traderBell?: never;
      /** Cannot be combined with a market operation. */
      importMarkets?: never;
    }
  | {
      /** One-time merge of up to 500 local market IDs. */
      importMarkets: number[];
      /** Cannot be combined with an import operation. */
      traderBell?: never;
      /** Cannot be combined with an import operation. */
      market?: never;
    }
);

/** Allowlisted notification destination; never interpret it as an arbitrary URL. */
export type MobileNotificationRoute =
  | {
      /** Public profile destination. */
      name: 'profile';
      /** Profile subaccount as bytes32. */
      subaccount: Hex;
    }
  | {
      /** Market destination. */
      name: 'market';
      /** Positive product ID. */
      productId: number;
    }
  | {
      /** Own portfolio destination. */
      name: 'portfolio';
    }
  | {
      /** Private receipt destination, loaded through signed Tip detail. */
      name: 'tip';
      /** Payment record UUID. */
      tipId: string;
    }
  | {
      /** Public Tip thread, optionally anchored to a reply. */
      name: 'tip_thread';
      /** Payment record UUID. */
      tipId: string;
      /** Public Feed UUID of the Tip, also used as its standalone thread root. */
      feedItemId: string;
      /** Original post root; null for a standalone Tip. */
      originPostId: string | null;
      /** Target reply UUID; null when opening the Tip itself. */
      replyItemId: string | null;
    }
  | {
      /** Ordinary Feed thread, optionally anchored to a reply. */
      name: 'feed_thread';
      /** Public Feed UUID of the thread root. */
      rootItemId: string;
      /** Target reply UUID; null when opening the root itself. */
      replyItemId: string | null;
    };

/** V2 push/Inbox navigation data; older notifications may omit rendered text. */
export interface MobileNotificationPayloadV2 {
  /** Payload protocol version. */
  payloadVersion: 2;
  /** Logical notification UUID for click deduplication. */
  notificationId: string;
  /** Private notifications such as post_trade require this wallet even for a public Feed thread. */
  recipientWallet: Hex;
  /** Registered notification type. */
  typeId: MobileNotificationTypeId;
  /** Supported template version. */
  templateVersion: 1;
  /** Named destination and its parameters. */
  route: MobileNotificationRoute;
  /** Server-rendered title when supplied by the notification type. */
  title?: string;
  /** Server-rendered body when supplied by the notification type. */
  body?: string;
}

/** Accepted logical notification with its first-seen state; does not prove device delivery. */
export interface MobileNotificationInboxItem {
  /** Logical notification UUID. */
  notificationId: string;
  /** Registered notification type. */
  typeId: MobileNotificationTypeId;
  /** Navigation data with rendered text only when supplied by the notification type. */
  data: MobileNotificationPayloadV2;
  /** Intent acceptance time in milliseconds. */
  createdAt: number;
  /** First acknowledgement in UTC milliseconds; null is unread, omission means unavailable read state. */
  seenAt?: number | null;
  /** Backend-computed trade attribution. */
  tradeWithin24h: boolean;
}

/** Private notification page, ordered newest first. */
export interface MobileNotificationInboxV2 {
  /** Accepted intents owned by the signing wallet. */
  notifications: MobileNotificationInboxItem[];
  /** Pass unchanged to the next request, or null when pagination is complete. */
  nextCursor: string | null;
}

/** The signing Identity's Creator Rate and earnings. */
export interface MobileCreatorEarningsSummary {
  /** Rate that prices the next attributed fill, 0 to 10,000 bps of the net fee. Never re-prices past earnings. */
  creatorRateBps: number;
  /** `assigned` while an operator-assigned rate is active, otherwise the service-wide `default`. */
  creatorRateSource: MobileCreatorRateSource;
  /** Label of the assigned rate, such as `Founding`; always null for `default`. */
  creatorRateLabel: string | null;
  /** End of the assigned rate in Unix milliseconds; null when open-ended and for `default`. */
  creatorRateEndsAtMs: number | null;
  /**
   * Whole micro-USDT0 earnings a claim would pay now, in x18 USD units. Excludes paid amounts and the open
   * claim; sub-micro dust stays in `lifetime`.
   */
  claimable: BigNumber;
  /** Sum of every creator earning on this network, in x18 USD units. */
  lifetime: BigNumber;
  /** Confirmed payouts (`paid` and `credited`), in x18 USD units. */
  paid: BigNumber;
  /** Smallest `claimable` a claim accepts, in x18 USD units. */
  minClaim: BigNumber;
  /** The open claim, or null when none is processing or under review. */
  activeClaim: MobileCreatorActiveClaim | null;
}

/** The open creator Payout Claim. */
export interface MobileCreatorActiveClaim {
  claimId: string;
  status: MobileCreatorActiveClaimStatus;
  /** Claimed amount in x18 USD units. */
  amount: BigNumber;
  /** Payout transaction hash, or null until broadcast. */
  txHash: Hex | null;
}

/** One creator Payout Claim. */
export interface MobileCreatorClaim {
  claimId: string;
  status: MobileCreatorClaimStatus;
  /** Claimed amount in x18 USD units. */
  amount: BigNumber;
  requestedAtMs: number;
  /** Null until the payout confirms on-chain. */
  paidAtMs: number | null;
  /** Null until the Endpoint credits the margin balance. */
  creditedAtMs: number | null;
  /** Payout transaction hash, or null until broadcast. */
  txHash: Hex | null;
  /** Reason for a `failed` claim, otherwise null. */
  failureReason: string | null;
}

/** Analytics event with the fields required by its interaction; unused wire fields are filled with null. */
export type MobileProductEvent = {
  /** Stable event UUID; reuse across retries. */
  clientEventId: string;
  /** Actual event time in milliseconds, within the past 7 days or next 5 minutes. */
  occurredAt: number;
} & (
  | {
      /** Notification open; not a read-state mutation. */
      eventName: 'notif_opened';
      /** Notification owned by the signing wallet. */
      notificationId: string;
      /** Not used for notification opens. */
      productId?: never;
      /** Not used for notification opens. */
      query?: never;
    }
  | {
      /** Market or chart interaction. */
      eventName: 'market_viewed' | 'chart_opened';
      /** Positive product ID. */
      productId: number;
      /** Not used for market/chart interactions. */
      notificationId?: never;
      /** Not used for market/chart interactions. */
      query?: never;
    }
  | {
      /** Search interaction. */
      eventName: 'search';
      /** Nonblank search query, at most 80 Unicode characters. */
      query: string;
      /** Not used for searches. */
      notificationId?: never;
      /** Not used for searches. */
      productId?: never;
    }
);

/**
 * Common params for signed requests that authenticate as a given subaccount.
 */
export interface MobileSignedRequestParams extends Subaccount, SignatureParams {
  /**
   * Optional nonce from {@link getMobileNonce}. For clock synchronization, use EngineWebClient.getTime()
   * from @nadohq/engine-client as a reference; the mobile service has no time endpoint. The receive deadline
   * must be later than mobile server time and no more than 100 seconds ahead, expressed in milliseconds.
   * The SDK does not fetch server time automatically; pass `getNowTimeMillis` to the client to default the
   * nonce from a synced clock.
   */
  nonce?: bigint;
}

/**
 * Common params for the unsigned notification requests, which name their target with an Expo push token
 * instead of a subaccount and signature — the counterpart to {@link MobileSignedRequestParams}. The backend
 * resolves the token's owning wallet and reads or mutates that wallet's state.
 */
export interface MobileWithExpoTokenParams {
  /** Expo push token, e.g. `ExponentPushToken[...]`. */
  expoToken: string;
}

/**
 * Params for {@link MobileClient.getUsernameAvailability}.
 */
export interface GetMobileUsernameAvailabilityParams {
  displayName: string;
}

/**
 * Opt-in extras for a profiles lookup. Each one adds fields that are otherwise absent from every returned
 * profile, and costs extra rate-limit weight per profile, so ask only for what the UI shows.
 */
export interface MobileProfilesInclude {
  /** Populates `followerCount` and `followingCount`. */
  followCounts?: boolean;
  /**
   * Populates `followSummary`, relative to `viewAs`. This viewer identity is an unauthenticated claim — the
   * route takes no signature — so do not treat the result as proof of who is asking.
   */
  followSummary?: { viewAs: Subaccount };
}

/**
 * Params for {@link MobileClient.getProfiles}.
 */
export interface GetMobileProfilesParams {
  /**
   * 1–`MOBILE_PROFILES_MAX_BATCH_SIZE` (25) distinct subaccounts. Duplicates and an empty list are rejected
   * rather than deduplicated, and results come back in this exact order.
   */
  subaccounts: Subaccount[];
  include?: MobileProfilesInclude;
}

/**
 * Params for {@link MobileClient.searchProfiles}.
 */
export interface SearchMobileProfilesParams {
  /**
   * Username prefix to match, 1-20 ASCII characters matching `MOBILE_PROFILE_SEARCH_QUERY_PATTERN`: a letter
   * or digit first, then letters, digits, `_` or `.`. Letters match case-insensitively; whitespace is not
   * trimmed, so normalize the input before sending it.
   */
  query: string;
  /** Same opt-in extras as {@link GetMobileProfilesParams.include}, applied to every match on the page. */
  include?: MobileProfilesInclude;
  /**
   * Opaque cursor from the previous page's {@link MobileProfileSearchPage.nextCursor}. Omit for the first
   * page. A cursor is bound to its normalized query but not to `include` or `limit`, so an enriched page
   * can continue an unenriched search; one issued for another query fails with
   * `INVALID_PROFILE_SEARCH_CURSOR`.
   */
  cursor?: string;
  /**
   * Page size, 1-`MOBILE_PROFILE_SEARCH_MAX_PAGE_SIZE` (50), or
   * 1-`MOBILE_PROFILE_SEARCH_MAX_ENRICHED_PAGE_SIZE` (25) when `include` asks for follow data; the backend
   * defaults to 25 when omitted.
   */
  limit?: number;
}

/**
 * Params for {@link MobileClient.getFeed}.
 */
export interface GetMobileFeedParams {
  /**
   * Minimum notional filter as a whole-dollar safe integer, at least `MOBILE_FEED_MIN_NOTIONAL_FLOOR`
   * ($1,000). Omit for the unfiltered feed.
   */
  minimumNotional?: number;
  /** Page size, 1–`MOBILE_FEED_MAX_PAGE_SIZE` (50); the backend defaults to 50 when omitted. */
  limit?: number;
  /**
   * Opaque keyset cursor from a prior page's {@link MobileFeedPage.nextCursor}. Send it back unchanged with
   * the exact same `minimumNotional` it was issued for.
   */
  cursor?: string;
}

/**
 * Params for {@link MobileClient.setBio}.
 */
export interface MobileSetBioParams extends MobileSignedRequestParams {
  /** Up to `MOBILE_BIO_MAX_LENGTH` (150) Unicode code points without null characters. Whitespace-only text clears the bio. */
  bio: string;
}

/**
 * Params for {@link MobileClient.setAvatar}.
 */
export interface MobileSetAvatarParams extends MobileSignedRequestParams {
  /** Null clears the saved image. */
  avatar: MobileAvatarSelection | null;
}

/**
 * Params for {@link MobileClient.createAvatarUpload}.
 */
export interface MobileCreateAvatarUploadParams extends MobileSignedRequestParams {
  /** Image size as an integer number of bytes, from 1 to `MOBILE_AVATAR_MAX_UPLOAD_BYTES` (5 MiB). */
  contentLength: number;
}

/**
 * Params for {@link MobileClient.setUsername}.
 */
export interface MobileSetUsernameParams extends MobileSignedRequestParams {
  /** User-facing name to claim, preserving casing. Must match `MOBILE_DISPLAY_NAME_PATTERN`. */
  displayName: string;
}

/**
 * Params for {@link MobileClient.setPrivateMode}.
 */
export interface MobileSetPrivateModeParams extends MobileSignedRequestParams {
  privateMode: boolean;
}

/**
 * Params for {@link MobileClient.setFollow}. The subaccount carried by {@link MobileSignedRequestParams} is
 * the signing Follower; `target` is the Profile on the other end of the relationship.
 */
export interface MobileSetFollowParams extends MobileSignedRequestParams {
  /** The Profile being followed or unfollowed. Must not be the signing subaccount. */
  target: Subaccount;
  /** `true` follows the target, `false` unfollows it. Both directions are idempotent. */
  isFollowing: boolean;
}

/**
 * Params for {@link MobileClient.setFollowBatch}. The subaccount carried by {@link MobileSignedRequestParams}
 * is the signing Follower; `targets` are the Profiles on the other end of each relationship.
 */
export interface MobileSetFollowBatchParams extends MobileSignedRequestParams {
  /**
   * 1 to `MOBILE_FOLLOW_BATCH_MAX_SIZE` (25) distinct Profiles, none of them the signing subaccount or an
   * isolated subaccount. The results keep this order.
   */
  targets: Subaccount[];
  /** `true` follows every target, `false` unfollows every target. Both directions are idempotent. */
  isFollowing: boolean;
}

/**
 * Common params for a Followers or Following page.
 */
export interface GetMobileFollowListParams {
  /** The Profile whose Followers or Following are being listed. */
  target: Subaccount;
  /**
   * Viewer to resolve the page against, which turns on familiar-first ordering and populates every row's
   * {@link MobileFollowListAccount.isFollowing}. Omit it for a plain recency-ordered list with no
   * `isFollowing` at all. The route is unsigned, so this is an unauthenticated claim rather than proof of
   * who is asking.
   */
  viewAs?: Subaccount;
  /**
   * Opaque cursor from the previous page's {@link MobileFollowListPage.nextCursor}. Omit for the first page.
   * A cursor is bound to its `viewAs` (including its absence), Profile, and list direction — reusing it
   * elsewhere fails with `INVALID_FOLLOW_CURSOR`.
   */
  cursor?: string;
  /**
   * Page size, 1–`MOBILE_FOLLOW_LIST_MAX_PAGE_SIZE` (50); the backend defaults to
   * `MOBILE_FOLLOW_LIST_DEFAULT_PAGE_SIZE` (25) when omitted.
   */
  limit?: number;
}

/**
 * Params for {@link MobileClient.getFollowers}.
 */
export type GetMobileFollowersParams = GetMobileFollowListParams;

/**
 * Params for {@link MobileClient.getFollowing}.
 */
export type GetMobileFollowingParams = GetMobileFollowListParams;

/**
 * Params for {@link MobileClient.registerExpoToken}.
 */
export interface MobileRegisterExpoTokenParams
  extends MobileSignedRequestParams, MobileWithExpoTokenParams {
  platform: MobileNotificationPlatform;
  /**
   * BCP-47 locale tag, max 35 chars.
   */
  locale?: string;
  /**
   * App version string, max 64 chars.
   */
  appVersion?: string;
}

/**
 * Params for {@link MobileClient.unregisterExpoToken}.
 */
export type MobileUnregisterExpoTokenParams = MobileWithExpoTokenParams;

/**
 * Params for {@link MobileClient.updateNotificationPreferences}.
 */
export interface MobileUpdateNotificationPreferencesParams extends MobileWithExpoTokenParams {
  preferences: MobileNotificationPreferences;
}

/**
 * Params for {@link MobileClient.getNotificationPreferences}.
 */
export type GetMobileNotificationPreferencesParams = MobileWithExpoTokenParams;

/**
 * Params for {@link MobileClient.getRegisteredWallet}.
 */
export type GetMobileRegisteredWalletParams = MobileWithExpoTokenParams;

/**
 * Params for {@link MobileClient.registerExpoTokenV2}.
 */
export interface MobileRegisterExpoTokenV2Params extends MobileRegisterExpoTokenParams {
  /** Actual notification types and routes supported by this device. */
  capabilities: MobileNotificationCapabilities;
}

/**
 * Params for {@link MobileClient.getNotificationRegistrationV2}.
 */
export type GetMobileNotificationRegistrationV2Params =
  MobileWithExpoTokenParams;

/**
 * Params for {@link MobileClient.getNotificationSettingsV2}.
 */
export type GetMobileNotificationSettingsV2Params = MobileWithExpoTokenParams;

/**
 * Params for {@link MobileClient.updateNotificationSettingsV2}.
 */
export interface MobileUpdateNotificationSettingsV2Params extends MobileWithExpoTokenParams {
  /** Latest settings revision; stale values fail with 6203. */
  expectedRevision: number;
  /** All nine original fields. Omit likesAndReplies or creatorEarnings to preserve its saved value. */
  settings: MobileNotificationSettings;
}

/**
 * Params for {@link MobileClient.getNotificationSubscriptions}; no Expo token is needed.
 */
export type GetMobileNotificationSubscriptionsParams =
  MobileSignedRequestParams;

/**
 * Params for {@link MobileClient.updateNotificationSubscriptions}.
 */
export interface MobileUpdateNotificationSubscriptionsParams extends MobileSignedRequestParams {
  /** Exactly one operation, with the latest subscription revision. */
  update: MobileNotificationSubscriptionsUpdate;
}

/**
 * Params for {@link MobileClient.getCreatorEarningsSummary}. The sender must be an Identity Subaccount.
 */
export type GetMobileCreatorEarningsSummaryParams = MobileSignedRequestParams;

/**
 * Params for {@link MobileClient.claimCreatorEarnings}. The sender must be an Identity Subaccount.
 */
export interface MobileClaimCreatorEarningsParams extends MobileSignedRequestParams {
  /** Lowercase UUID v4 generated once per claim attempt; reuse it when retrying that attempt. */
  claimId: string;
}

/**
 * Params for {@link MobileClient.claimHyperliquidProfile}. The sender must be an Identity Subaccount, and its
 * wallet is the Hyperliquid wallet whose tracked profile is claimed.
 */
export type MobileClaimHyperliquidProfileParams = MobileSignedRequestParams;

/** Params for {@link MobileClient.getTrackedTraderProfile} and {@link MobileClient.getTrackedTraderBalanceChart}. */
export interface GetMobileTrackedTraderParams {
  /** The tracked trader's subaccount, the `tracked_subaccount` of its profile. */
  subaccount: Subaccount;
}

/** Params for {@link MobileClient.getTrackedTraderPositions}. */
export interface GetMobileTrackedTraderPositionsParams extends GetMobileTrackedTraderParams {
  /** True for open positions only, false for closed only; omit for both. */
  open?: boolean;
  /** Order by close instead of open; requires `open: false`. */
  orderByCloseId?: boolean;
  /** `nextCursor` of the previous page, with the same `open` and `orderByCloseId`. */
  cursor?: string;
  /** Page size, 1-500; the backend defaults to 100. */
  limit?: number;
}

/** Stored profile and Hyperliquid account numbers of a tracked trader. Amounts and ratios are x18 units. */
export interface MobileTrackedTraderProfile {
  /** The tracked trader's subaccount, a hash of the wallet. */
  trackedSubaccount: Hex;
  /** The Hyperliquid wallet. */
  wallet: Hex;
  /** Public name, the owner's Purps name once claimed; null when there is none. */
  displayName: string | null;
  /** Public avatar URL, the owner's Purps avatar once claimed; null when there is none. */
  avatarUrl: string | null;
  /** X handle without the `@`; null when the data provider has none. */
  xHandle: string | null;
  /** Whether the data provider marks the trader as verified. */
  verified: boolean;
  /** Size and profit cohorts; empty when the data provider has none or the profile is claimed. */
  labels: string[];
  /** 30-day perp profit; null when the data provider has none or the profile is private. */
  perpPnl30d: BigNumber | null;
  /** Whether the owner claimed the profile. */
  linked: boolean;
  /**
   * Whether the Purps account that claimed the profile is private. The account numbers are then null, and the
   * balance chart and positions fail with `TRACKED_PROFILE_NOT_FOUND`.
   */
  privateMode: boolean;
  /** Perp account value; null when the account was never read, never zero. */
  balance: BigNumber | null;
  /** Withdrawable amount; null when the account was never read. */
  cash: BigNumber | null;
  /** Cross margin ratio; null when unknown or the cross account value is zero. */
  accountRisk: BigNumber | null;
  /** Total notional over account value; null when unknown or the account value is zero. */
  accountLeverage: BigNumber | null;
  /** Time Hyperliquid read the account, in Unix milliseconds; null when never read. */
  accountAsOfMs: number | null;
}

/**
 * Account value and profit history of a tracked trader: the periods of the indexer client's `getPortfolio` that
 * the backend sends.
 */
export type MobileTrackedTraderBalanceChart = Pick<
  GetIndexerPortfolioResponse,
  'day' | 'week' | 'month'
>;

/**
 * One position of a tracked trader. Amounts are x18 units, prices decimal units, and a null value is unknown,
 * never zero.
 */
export interface MobileTrackedTraderPosition {
  /** The position's own ID, as on the feed's position card. */
  positionId: string;
  /** Market product ID. */
  productId: number;
  /** Position direction. */
  direction: MobileFeedTradePositionDirection;
  /** Null until the margin mode has been observed. */
  marginMode: MobileFeedMarginMode | null;
  /** Fill time in ms times 1,000,000 plus a rank, not a Nado submission index; null when unknown. */
  openId: string | null;
  /** Same numbering as `openId`; "-1" while open. */
  closeId: string;
  /** Current size; zero once closed. */
  amount: BigNumber;
  /** Entry price; null when unknown. */
  averageEntryPrice: BigNumber | null;
  /** A closed position's exit price; null while open. */
  averageExitPrice: BigNumber | null;
  /** Last stored notional while open, or the notional at the close; null when unknown. */
  notional: BigNumber | null;
  /** Effective leverage, or an unknown basis with no value. */
  leverage: MobileSocialFeedLeverage;
  /** Unrealized PnL while open; the final PnL including fees and funding once closed. */
  pnl: MobileSocialFeedPnl;
  /** Trading profit before fees and funding; null until settled. */
  realizedPnl: BigNumber | null;
  /** Funding; null until read. */
  netFundingPayment: BigNumber | null;
  /** Net entry cost while open; null when closed. */
  netEntryUnrealized: BigNumber | null;
  /** Opening time in seconds; null when unknown. */
  openTimestamp: number | null;
  /** Closing time in seconds, or the last state's time while open. */
  updateTimestamp: number;
  /** `liquidate_subaccount` for a liquidation, otherwise null. */
  closeReason: 'liquidate_subaccount' | null;
  /** Liquidation price as Hyperliquid states it; null when unknown or closed. */
  estimatedLiquidationPrice: BigNumber | null;
  /** Availability of the liquidation price; `not_applicable` once closed. */
  liquidationPriceQuality: MobileSocialFeedLiquidationPriceQuality;
  /** Time the liquidation price was read, in Unix milliseconds. */
  liquidationPriceAsOfMs: number | null;
}

/** A page of a tracked trader's positions. */
export interface MobileTrackedTraderPositionsPage {
  /** Newest opened first, or newest closed first with `orderByCloseId`. */
  positions: MobileTrackedTraderPosition[];
  /** Pass unchanged to read the next page; null on the last. */
  nextCursor: string | null;
}

/** Link between a tracked Hyperliquid profile and the Purps account that claimed it. */
export interface MobileClaimHyperliquidProfileResult {
  /** The tracked profile's subaccount ID, which does not contain the wallet. */
  trackedSubaccount: Hex;
  /** The claiming Identity Subaccount. */
  purpsSubaccount: Hex;
  /** False when the same link already existed. */
  created: boolean;
}

/**
 * Params for {@link MobileClient.getNotificationInboxV2}; no Expo token is needed.
 */
export interface GetMobileNotificationInboxV2Params extends MobileSignedRequestParams {
  /** Previous nextCursor; omit or pass null for the first page. */
  cursor?: string | null;
  /** Page size from 1 to 50; omission/null uses the server default of 20. */
  limit?: number | null;
  /**
   * Up to 64 types from MOBILE_NOTIFICATION_TYPE_IDS that this SDK can decode.
   * Omission returns the legacy types; an empty array returns no notifications.
   * Include supported Tip and Feed types explicitly to receive their notifications.
   * Keep the same filter throughout pagination.
   */
  supportedTypes?: MobileNotificationTypeId[];
}

/** Explicit notification acknowledgement, separate from Tip receipt acknowledgement and analytics. */
export interface MobileMarkNotificationsSeenParams extends MobileSignedRequestParams {
  /** One to fifty displayed notification UUIDs; the server deduplicates and commits atomically. */
  notificationIds: string[];
}

/**
 * Params for {@link MobileClient.recordProductEvents}.
 */
export interface MobileRecordProductEventsParams extends MobileSignedRequestParams {
  /** One to fifty events, validated and committed atomically. */
  events: MobileProductEvent[];
}

/** Official account-level 30-day PnL badge, independent of position PnL. */
export interface MobileSocialFeedTraderBadge {
  /** Qualification tier. */
  code: MobileSocialFeedTraderBadgeCode;
  /** Signed integer in x18 units. */
  pnl: BigNumber;
  /** Stable compatibility identifier for the official Portfolio month result. */
  metricKey: 'account_pnl_30d_equity';
  /** PnL window label. */
  window: '30d';
  /** Official source timestamp in Unix milliseconds. */
  sourceAsOfMs: number;
  /** Fetch completion timestamp in Unix milliseconds. */
  fetchedAtMs: number;
  /** Qualification snapshot UUID. */
  snapshotId: string;
}

/** Public author identity and the selected viewing account's follow state. */
export interface MobileSocialFeedAuthor extends MobileIdentitySummary {
  /** Selected viewAs account's follow state; null without a viewing account. */
  isFollowing: boolean | null;
  /** Null when no qualifying badge is available. */
  traderBadge: MobileSocialFeedTraderBadge | null;
  /** Null when the author has too little recent data or is inactive. */
  tradingStyle: MobileSocialFeedTradingStyle | null;
  /** Stale means the last successful cohort is used after a refresh failure. */
  traderDataStatus: MobileSocialFeedTraderDataStatus;
  /** Present only for a tracked Hyperliquid trader: whether its owner has claimed the profile. Absent for a Nado author. */
  linked?: boolean;
}

/** Market metadata from the service's authoritative market source. */
export interface MobileSocialFeedMarket {
  /** Market product ID. */
  productId: number;
  /** Market symbol. */
  symbol: string;
  /** Logo URL when available. */
  logoUrl: string | null;
  /** Social feed category when known. */
  category: MobileSocialFeedMarketCategory | null;
  /** Original market categories. */
  sourceCategories: MobileSocialFeedSourceCategory[];
}

/** Position PnL with explicit accounting basis and data quality. */
export interface MobileSocialFeedPnl {
  /** Signed x18 integer; null means unknown, not zero. */
  amount: BigNumber | null;
  /** Open positions exclude fees/funding; closed results include them. */
  basis: MobileSocialFeedPnlBasis;
  /** Closed positions use frozen results. */
  mode: MobileSocialFeedPnlMode;
  /** Source timestamp in Unix milliseconds. */
  asOfMs: number;
  /** Whether accounting is complete, pending, or unavailable. */
  quality: MobileSocialFeedPnlQuality;
}

/**
 * ROI denominator in the same x18 units as PnL. Calculate pnl.amount / amount * 100 only when
 * both qualities are ready, both amounts are non-null, and the denominator is positive.
 */
export interface MobileSocialFeedRoiBasis {
  /** USDT0 denominator in x18 units, not a percentage; null means unknown. */
  amount: BigNumber | null;
  /** Margin accounting used to derive the denominator. */
  basis: MobileSocialFeedRoiBasisType;
  /** Source timestamp in Unix milliseconds, or null when unknown. */
  asOfMs: number | null;
  /** Availability of the denominator, independent of PnL quality. */
  quality: MobileSocialFeedRoiBasisQuality;
}

/** Complete mutable position fields delivered together at one version. */
export interface MobileSocialFeedPositionPatch {
  /**
   * Returned by getPositionHistory and getFeedUpdates; omitted by other reads and writes.
   * Updates can supply this even when the initial response omitted it.
   */
  roiBasis?: MobileSocialFeedRoiBasis;
  /** Additional metrics for a position history session, when supplied. */
  currentPosition?: MobileSocialFeedHistoryMetrics;
  /** Position lifecycle UUID. */
  positionId: string;
  /** Venue the position was traded on. */
  source: MobileSocialFeedPositionSource;
  /** Positive integer string; compare as integers without Number conversion. */
  positionVersion: string;
  /** Position state timestamp in Unix milliseconds. */
  stateAsOfMs: number;
  /** Remaining average entry price in decimal units, frozen on close; null if unknown. */
  entryPrice: BigNumber | null;
  /** Basis of the displayed size and entry price. */
  displayBasis: MobileSocialFeedPositionDisplayBasis;
  /** Closing snapshot reference time, or null. */
  snapshotAtMs: number | null;
  /** Absolute quantity in x18 units. */
  quantity: BigNumber;
  /** Notional value in x18 units. */
  notional: BigNumber;
  /** Current lifecycle state. */
  state: MobileSocialFeedPositionState;
  /** Completeness of the available historical facts. */
  historyQuality: MobileSocialFeedHistoryQuality;
  /** Margin mode; null for a Hyperliquid position until its margin mode has been observed. */
  marginMode: MobileFeedMarginMode | null;
  /** Current or closing leverage. */
  leverage: MobileSocialFeedLeverage;
  /** Leverage reference time; null when unknown or inapplicable. */
  leverageAtMs: number | null;
  /** Current remaining PnL or the closed lifecycle's net result. */
  pnl: MobileSocialFeedPnl;
}

/** Position displayed inside an automatic trade card. */
export interface MobileSocialFeedPositionCard extends MobileSocialFeedPositionPatch {
  /** Market product ID. */
  productId: number;
  /** Market display metadata. */
  market: MobileSocialFeedMarket;
  /** Position direction. */
  direction: MobileFeedTradePositionDirection;
}

/** Interaction counters and the viewing account's relationship state. */
export interface MobileSocialFeedInteraction {
  /** Number of likes. */
  likeCount: number;
  /** Number of comments. */
  commentCount: number;
  /** Number of recorded views. */
  viewCount: number;
  /** Null when no viewing account is selected. */
  likedByMe: boolean | null;
}

/** Capability flags for a social feed item. */
export interface MobileSocialFeedCapabilities {
  /** Whether liking is available. */
  canLike: boolean;
  /** Whether commenting is available. */
  canComment: boolean;
  /** Whether exposure recording is available. */
  canRecordView: boolean;
  /**
   * Show tipping only when true and the author wallet differs from the current wallet.
   * Omission does not enable tipping.
   */
  canTip?: boolean;
}

/** Comment preview metadata for a social trade card. */
export interface MobileSocialFeedCommentPreview {
  /** Most recent readable replies. */
  items: MobileSocialFeedReply[];
  /** Comment count. */
  totalCount: number;
  /** Opens the first complete group page in the same snapshot; do not prepend preview items. */
  nextCursor: string | null;
}

/** Uploaded feed image metadata; bytes are fetched separately with the reading session. */
export interface MobileSocialFeedUploadedImage {
  /** Image UUID. */
  imageId: string;
  /** Backend path for the original image bytes. */
  url: string;
  /** Display-orientation width in pixels. */
  width: number;
  /** Display-orientation height in pixels. */
  height: number;
  /** Detected content type. */
  contentType: 'image/jpeg' | 'image/png';
  /** Original file size in bytes. */
  byteSize: number;
  /** Always-present thumbnail (longest edge ≤ 512, never upscaled). */
  thumbnail: MobileSocialFeedImageThumbnail;
}

/** Caller-provided dimensions of the exact external image URL being published. */
export interface MobileSocialFeedExternalImageDimensions {
  /** Width in pixels; an integer from 1 through 4,294,967,295. */
  width: number;
  /** Height in pixels; an integer from 1 through 4,294,967,295. */
  height: number;
}

/** External image loaded directly from its URL without Mobile session headers. */
export interface MobileSocialFeedExternalImage {
  /** Original HTTP/HTTPS URL; no upload metadata or thumbnail is provided. */
  url: string;
  /** Caller-provided width in pixels; omitted with height when unknown. */
  width?: number;
  /** Caller-provided height in pixels; omitted with width when unknown. */
  height?: number;
}

/** Uploaded image metadata or an external URL; uploaded images precede external images. */
export type MobileSocialFeedImage =
  | MobileSocialFeedUploadedImage
  | MobileSocialFeedExternalImage;

/** Thumbnail metadata for an uploaded feed image. */
export interface MobileSocialFeedImageThumbnail {
  /** Backend path for the thumbnail bytes. */
  url: string;
  /** Thumbnail width in pixels. */
  width: number;
  /** Thumbnail height in pixels. */
  height: number;
}

/** Coverage of the candidate authors in a qualification snapshot. */
export interface MobileSocialFeedCohortCoverage {
  /** Coverage domain. */
  scope: 'eligible_content_candidates';
  /** Candidate author count. */
  totalAuthors: number;
  /** Authors queried for this snapshot. */
  queriedAuthors: number;
  /** A successful response requires complete coverage. */
  complete: true;
}

/** Shared qualification snapshot used for Top Traders eligibility and badges. */
export interface MobileSocialFeedCohort {
  /** Cohort UUID. */
  snapshotId: string;
  /** Ready or the previous successful snapshot after a refresh failure. */
  status: MobileSocialFeedCohortStatus;
  /** Coverage of all eligible candidate authors. */
  coverage: MobileSocialFeedCohortCoverage;
}

/** Metadata shared by social feed content. */
export interface MobileSocialFeedItemBase {
  /** Item UUID. */
  id: string;
  /** Whether authored analysis exists. */
  hasAnalysis: boolean;
  /** Parsed drawing document, or null when no drawing is readable. */
  drawing: MobileSocialFeedDrawing | null;
  /** Author identity, badge, and follow perspective. */
  author: MobileSocialFeedAuthor;
  /** Creation time in Unix milliseconds. */
  createdAtMs: number;
  /** Sorting time in Unix milliseconds. */
  displayAtMs: number;
  /** Placement in the current session, omitted by older servers. */
  surfaceReason?: MobileSocialFeedSurfaceReason;
  /** Positive integer version string. */
  version: string;
  /** Market metadata. */
  market: MobileSocialFeedMarket;
  /** Server capability flags, subject to the corresponding write switches. */
  capabilities: MobileSocialFeedCapabilities;
}

/** Content shared by authored posts and trade cards. */
export interface MobileSocialFeedContentBase extends MobileSocialFeedItemBase {
  /** Bound images in display order; empty when none. */
  images: MobileSocialFeedImage[];
  /** Card text, empty for automatic cards. */
  text: string;
  /** Mentions in the original, unmodified text. */
  mentions: MobileSocialFeedMention[];
  /** Current or frozen position display. */
  position: MobileSocialFeedPositionCard;
  /** Interaction counters. */
  interaction: MobileSocialFeedInteraction;
  /** Readable comment preview. */
  commentPreview: MobileSocialFeedCommentPreview;
  /** Public Tip total in USDT0 x18 units when enabled; zero means none, omission hides the amount. */
  publicTipTotal?: BigNumber;
}

/** Trade card with optional authored text and analysis. */
export interface MobileSocialFeedTradeCard extends MobileSocialFeedContentBase {
  /** Card discriminant. */
  kind: 'trade_card';
  /** Trading action. */
  action: MobileSocialFeedTradeCardAction;
}

/** Fields shared by size-change and liquidation trade rows. */
export interface MobileSocialFeedTradeRowBase extends MobileSocialFeedItemBase {
  /** Row discriminant. */
  kind: 'trade_row';
  /** Associated lifecycle UUID. */
  positionId: string;
  /** Venue the position was traded on. */
  source: MobileSocialFeedPositionSource;
  /** Position direction. */
  direction: MobileFeedTradePositionDirection;
  /** Historical margin mode; null for a Hyperliquid position until its margin mode has been observed. */
  marginMode: MobileFeedMarginMode | null;
  /** Historical action leverage, not the position's current leverage. */
  leverage: MobileSocialFeedLeverage;
  /** Historical leverage reference time. */
  leverageAtMs: number | null;
  /** Number of aggregated trades. */
  tradeCount: number;
  /** Absolute traded quantity in x18 units. */
  quantity: BigNumber;
  /** Actual execution price in decimal units, never an Oracle substitution. */
  averagePrice: BigNumber | null;
}

/** A size-change row or liquidation row with independently nullable financial facts. */
export type MobileSocialFeedTradeRow = MobileSocialFeedTradeRowBase &
  (
    | {
        /** Ordinary size-change action. */
        action: MobileSocialFeedTradeSizeChangeAction;
        /** Executed notional in x18 units. */
        notional: BigNumber;
      }
    | {
        /** Liquidation discriminant. */
        action: 'liquidated';
        /** Quantity times event Oracle; null if that Oracle is unknown. */
        notional: BigNumber | null;
        /** Entry price immediately before the event, in decimal units. */
        entryPrice: BigNumber | null;
        /** Event Oracle price in decimal units, used for display and size filtering. */
        liquidationOraclePrice: BigNumber | null;
        /** Actual execution price in decimal units, independent of Oracle. */
        liquidationExecutionPrice: BigNumber | null;
        /** Signed action PnL excluding ordinary fees/funding, or null. */
        realizedPnlDelta: BigNumber | null;
      }
  );

/** Discriminated social feed content. */
export type MobileSocialFeedItem =
  | MobileSocialFeedTradeCard
  | MobileSocialFeedTradeRow
  | MobileSocialFeedPost
  | MobileSocialFeedReply
  | MobileSocialFeedTip;

/** Public, verified-credit Tip, independent of any market or linked position. */
export interface MobileSocialFeedTip extends Omit<
  MobileSocialFeedItemBase,
  'hasAnalysis' | 'drawing' | 'market'
> {
  /** Public Tip discriminant. */
  kind: 'tip';
  /** Tips do not carry authored analysis. */
  hasAnalysis: false;
  /** Tips do not carry a drawing. */
  drawing: null;
  /** Tips do not belong to a market. */
  market: null;
  /** Payment record UUID, distinct from this item's public id. */
  tipId: string;
  /** Sending participant; also represented by author. */
  sender: MobileTipParticipant;
  /** Receiving participant. */
  recipient: MobileTipParticipant;
  /** Cash asset product ID. */
  productId: 0;
  /** Verified net recipient amount in integer x18 units. */
  netAmount: BigNumber;
  /** Only public Tips produce a public Feed item. */
  visibility: 'public';
  /** Original message, or null. */
  note: string | null;
  /** Background identifier fixed at admission. */
  backgroundId: string;
  /** Opaque background version fixed at admission. */
  backgroundVersion: string;
  /** Saved original-post UUID, or null for a profile Tip. */
  originPostId: string | null;
  /** Current original-post readability, or null when no reference exists. */
  originAvailability: MobileTipOriginAvailability | null;
  /** Readable original-post summary, or null. */
  original: MobileSocialFeedCompactCard | null;
  /** Original admission time in UTC milliseconds. */
  submittedAtMs: number;
  /** Verified recipient credit time in UTC milliseconds. */
  creditedAtMs: number;
  /** This Tip item's own interaction state. */
  interaction: MobileSocialFeedInteraction;
  /** Readable replies to this Tip. */
  commentPreview: MobileSocialFeedCommentPreview;
}

/** Idle-renewed social feed reading session. Credentials and cursors must be returned unchanged. */
export interface MobileSocialFeedReadSession {
  /** Session identifier. */
  sessionId: string;
  /** Feed, item, or full position history session. */
  mode: MobileSocialFeedReadSessionMode;
  /** Current idle expiration in Unix milliseconds; legitimate session requests renew it. */
  expiresAtMs: number;
  /** Initial update baseline, distinct from the page cursor. */
  updateCursor: string | null;
  /** Credential for this reading session. Do not log or cache publicly. */
  viewerToken: string;
}

/** Fixed-window list response; an empty page can still have a next cursor. */
export interface MobileSocialFeedPage {
  /** Reading session and its browser credential. */
  readSession: MobileSocialFeedReadSession;
  /** Visible items in server order; deduplicate by ID without local reordering. */
  items: MobileSocialFeedItem[];
  /**
   * Zero-based insertion offset into this page's `items` for the divider after the session's last promoted
   * unseen item. `0` places it before the first item and `items.length` places it after the last item.
   * Only the page containing that boundary has a non-null offset. `null` means no divider on this page.
   * Older servers may omit the field.
   */
  caughtUpIndex?: number | null;
  /** Opaque cursor; null only when pagination is complete. */
  nextCursor: string | null;
  /** New-content baseline, not a pagination or update cursor. */
  watermark: string;
}

/** Main-feed page with its ordering version. */
export interface MobileSocialFeedRankedPage extends MobileSocialFeedPage {
  /** Ordering contract, such as chronological-v1 or unseen-posts-v1. */
  rankingVersion: string;
}

/** Top Traders page, with one shared qualification snapshot for eligibility and badges. */
export interface MobileSocialFeedTopTradersPage extends MobileSocialFeedRankedPage {
  /** Author eligibility snapshot. */
  cohort: MobileSocialFeedCohort;
}

/** Item details with either a new item session or the reused authorized session. */
export interface MobileSocialFeedItemResponse {
  /** Full visible item. */
  item: MobileSocialFeedItem;
  /** Session authorized for subsequent updates. */
  readSession: MobileSocialFeedReadSession;
}

/** Mutable item fields. On reset, an omitted publicTipTotal clears its prior display value. */
export interface MobileSocialFeedItemPatch {
  /** Updated reply attachment; null clears it, omission leaves it unchanged. */
  attachedPosition?: MobileSocialFeedPositionCard | null;
  /** Updated reply attachment visibility. */
  attachmentStatus?: MobileSocialFeedAttachmentStatus;
  /** Current author identity, follow state, and qualification badge. */
  author: MobileSocialFeedAuthor;
  /** Target item UUID. */
  itemId: string;
  /** Positive integer version string. */
  version: string;
  /** Updated interaction counters. */
  interaction?: MobileSocialFeedInteraction;
  /** Updated capability object; never null. Omission leaves existing flags unchanged. */
  capabilities?: MobileSocialFeedCapabilities;
  /** Updated USDT0 x18 total; never null. Zero means none; omission clears it when reset is true. */
  publicTipTotal?: BigNumber;
  /** Updated Tip sender profile; retain the full item's payment identifiers and amount. */
  sender?: MobileTipParticipant;
  /** Updated Tip recipient profile. */
  recipient?: MobileTipParticipant;
  /** Saved original-post UUID for a Tip, or null when no reference exists. */
  originPostId?: string | null;
  /** Current original-post readability, or null when no reference exists. */
  originAvailability?: MobileTipOriginAvailability | null;
  /**
   * Complete root preview for reply patches or source-post preview for Tip patches.
   * Optional because this patch type is shared across all feed item kinds. Tip patches always include
   * this field, with null when the source post is absent or unreadable. Omission leaves the existing
   * preview unchanged; null clears it. Replace the complete preview even when version is unchanged.
   */
  original?: MobileSocialFeedCompactCard | null;
  /** Updated display timestamp; does not reorder the current list. */
  displayAtMs: number;
  /** Updated aggregate count. */
  tradeCount?: number;
  /** Updated quantity in x18 units. */
  quantity?: BigNumber;
  /** Updated notional; liquidation Oracle may be unknown. */
  notional?: BigNumber | null;
  /** Updated actual execution price in decimal units. */
  averagePrice?: BigNumber | null;
  /** Historical liquidation entry price in decimal units. */
  entryPrice?: BigNumber | null;
  /** Updated liquidation Oracle price in decimal units. */
  liquidationOraclePrice?: BigNumber | null;
  /** Updated actual liquidation execution price in decimal units. */
  liquidationExecutionPrice?: BigNumber | null;
  /** Updated signed action PnL. */
  realizedPnlDelta?: BigNumber | null;
  /** Updated historical row leverage. */
  leverage?: MobileSocialFeedLeverage;
  /** Updated historical leverage reference time. */
  leverageAtMs?: number | null;
}

/** Batched viewport updates; apply only the current viewport's latest request sequence. */
export interface MobileSocialFeedUpdates {
  /** Item deltas, independent of current-position patches. */
  itemPatches: MobileSocialFeedItemPatch[];
  /** Complete mutable position facts at one version. */
  positionPatches: MobileSocialFeedPositionPatch[];
  /** Previously authorized targets that can no longer be read. */
  unavailableTargets: MobileSocialFeedUnavailableTarget[];
  /** New-content hint; always zero for directly created item sessions. */
  newItemsCount: number;
  /** Baseline to use for the next update call with the same viewport. */
  updateCursor: string;
  /**
   * Full snapshot of applicable mutable fields; currently always true. Apply mutable fields even when
   * the version is unchanged, clearing a prior publicTipTotal if it is omitted. Retain each Tip's
   * immutable payment identifiers and amount from its full item.
   */
  reset: boolean;
  /** Echoed viewport revision. */
  viewportRevision: number;
  /** Echoed request sequence. */
  requestSeq: number;
}

/** Public browsing requires no wallet, identity registration, or one-click trading setup. */
export interface MobileSocialFeedReadParams {
  /**
   * Non-isolated viewing account used for relationship state. Profile, position, and item reads also
   * include that account's own hidden content under the account_view policy; this does not prove ownership.
   */
  viewAs?: Subaccount;
  /** Reuse the original browser credential for pagination and existing sessions. */
  viewerToken?: string;
}

/** Filters and fixed-session pagination common to all six social feed lists. */
export interface MobileSocialFeedListParams {
  /** OR-ed content filters; empty or omitted means all. */
  feedTypes?: MobileSocialFeedType[];
  /** Strict minimum in whole dollars, including 500; omit for all sizes. */
  minimumNotional?: number;
  /**
   * Only items whose position came from this source; omit for both. Tips have no position and are excluded.
   * Reuse the same value when paging a session.
   */
  source?: MobileSocialFeedPositionSource;
  /** Page size, 1–50; server default is 20. */
  limit?: number;
  /** Required with cursor; reuse the original filters, target, viewAs, credential, and limit. */
  sessionId?: string;
  /** Opaque cursor returned by nextCursor. Never substitute an update cursor. */
  cursor?: string;
}

/** Common filters and viewing context for main feeds and author feeds. */
export interface MobileSocialFeedCategorizedParams
  extends MobileSocialFeedListParams, MobileSocialFeedReadParams {
  /** Omit to include all market categories. */
  marketCategory?: MobileSocialFeedMarketCategory;
}

/** For You request with optional market category, viewing account, and public Tips. */
export type GetMobileForYouFeedParams = MobileSocialFeedCategorizedParams;

/** Top Traders request; eligibility uses account PnL and results remain chronological. */
export type GetMobileTopTradersFeedParams = MobileSocialFeedCategorizedParams;

/** Public content from the selected account's follow graph; no signature is required. */
export type GetMobileFriendsFeedParams = MobileSocialFeedCategorizedParams & {
  /** Required on every request, including pagination; no existing identity row is needed. */
  viewAs: Subaccount;
};

/**
 * Profile feed request for authored content and public Tips sent or received by the target subaccount.
 * A received Tip's author is its sender, which can differ from the target subaccount.
 */
export type GetMobileProfileFeedParams = MobileSocialFeedCategorizedParams & {
  /** Profile subaccount, independent of the viewAs account. */
  subaccount: Subaccount;
};

/** Market list request; marketCategory is not accepted. */
export type GetMobileMarketFeedParams = MobileSocialFeedListParams &
  MobileSocialFeedReadParams & {
    /** Non-negative target product ID. */
    productId: number;
  };

/** Published content in a lifecycle, not the complete position history. */
export type GetMobilePositionFeedParams = MobileSocialFeedListParams &
  MobileSocialFeedReadParams & {
    /** Target position UUID. */
    positionId: string;
  };

/** Item request; omit sessionId to create an item reading session directly. */
export type GetMobileFeedItemParams = MobileSocialFeedReadParams &
  (
    | {
        /** Public Feed item UUID; cannot be combined with tipId. */
        itemId: string;
        /** Payment selector is not used with itemId. */
        tipId?: never;
      }
    | {
        /** Payment UUID resolving a readable public Tip. */
        tipId: string;
        /** Public item selector is not used with tipId. */
        itemId?: never;
      }
  ) & {
    /** Preview size, 0–3. */
    commentPreviewLimit?: number;
    /** Existing session authorized for the item. */
    sessionId?: string;
  };

/** Viewport update request; requires the original viewerToken. */
export type GetMobileFeedUpdatesParams = {
  /** Inherited from the original session; updates cannot select a different viewing account. */
  viewAs?: never;
  /** Current reading session. */
  sessionId: string;
  /** Up to 50 distinct, already delivered item UUIDs. */
  visibleItemIds: string[];
  /** Up to 20 distinct, authorized position UUIDs. */
  visiblePositionIds: string[];
  /** Baseline from the last accepted update; omit for a changed viewport. */
  updateCursor?: string | null;
  /** Increment whenever the visible set changes. */
  viewportRevision: number;
  /** Increment on every request within the session, including after viewport changes; never reset for a new viewport. */
  requestSeq: number;
  /** Credential belonging to the original public session. */
  viewerToken: string;
};

/** Parsed drawing; data is opaque to the SDK and may legitimately be false or zero. */
export interface MobileSocialFeedDrawing {
  /** Already parsed drawing document; do not JSON.parse again. */
  data: unknown;
  /** Original creation time in milliseconds. */
  createdAtMs: number;
  /** Last update time in milliseconds. */
  updatedAtMs: number;
}

/** Nonrecursive root/source preview carried by replies and Tips; Tip roots have a null position. */
export interface MobileSocialFeedCompactCard {
  /** UUID of the reply's root item or the Tip's source post. */
  id: string;
  /** Author of the reply's root item or the Tip's source post. */
  author: MobileSocialFeedAuthor;
  /**
   * Creation time in Unix milliseconds of the reply's root item or the Tip's source post.
   * Present even when `position` is null and independent of display time.
   */
  createdAtMs: number;
  /** Original text excerpt. */
  textExcerpt: string;
  /** Visible position summary, or null. */
  position: Pick<
    MobileSocialFeedPositionCard,
    'positionId' | 'source' | 'market' | 'direction' | 'state' | 'notional'
  > | null;
  /** Whether the root has published analysis. */
  hasAnalysis: boolean;
}

/** Authored position post, including text-only, drawing-only, and combined content. */
export interface MobileSocialFeedPost extends MobileSocialFeedContentBase {
  /** Post discriminant. */
  kind: 'post';
}

/** Reply with independently permissioned position attachment and nonrecursive root preview. */
export interface MobileSocialFeedReply extends Omit<
  MobileSocialFeedItemBase,
  'market'
> {
  /** Reply discriminant. */
  kind: 'reply';
  /** Root market metadata; null for replies beneath a public Tip. */
  market: MobileSocialFeedMarket | null;
  /** Bound images in display order; empty when none. */
  images: MobileSocialFeedImage[];
  /** Original text. */
  text: string;
  /** Mentions in the text. */
  mentions: MobileSocialFeedMention[];
  /** Actual root item UUID. */
  rootItemId: string;
  /** Omitted for a direct reply to the root. */
  replyToItemId?: string;
  /** Author being replied to, or null. */
  replyToAuthor: MobileSocialFeedAuthor | null;
  /** Readable attachment; null when absent or unavailable. */
  attachedPosition: MobileSocialFeedPositionCard | null;
  /** Distinguishes an absent attachment from an unreadable one. */
  attachmentStatus: MobileSocialFeedAttachmentStatus;
  /** Root preview; does not register root exposure. */
  original: MobileSocialFeedCompactCard;
  /** Reply interaction state. */
  interaction: MobileSocialFeedInteraction;
}

/** Current eligibility hints; actual writes still recheck the signed author. */
export interface MobileSocialFeedPublishablePosition {
  /** Candidate position. */
  position: MobileSocialFeedPositionCard;
  /** Whether this account can publish. */
  canPublish: boolean;
  /** Whether this account can attach the position to a comment. */
  canAttachToComment: boolean;
  /** Whether this account can first add analysis. */
  canDrawAnalysis: boolean;
  /** Unavailability explanation, or null. */
  unavailableReason: string | null;
}

/** An authoritative lifecycle segment of an order. */
export interface MobileSocialFeedActionCandidate {
  /** Action UUID. */
  actionId: string;
  /** Lifecycle UUID. */
  positionId: string;
  /** Lifecycle action. */
  action: MobileSocialFeedAction;
  /** Current publishing eligibility, not proof of caller ownership. */
  canPublish: boolean;
  /** Publication restriction, or null when eligible. */
  unavailableReason: MobileSocialFeedActionUnavailableReason | null;
}

/** Additional history metrics; unavailable values are not zero. */
export interface MobileSocialFeedHistoryMetrics {
  /** Archive's fee-exclusive average exit price in decimal units. Older servers omit it from patches. */
  averageExitPrice?: BigNumber | null;
  /** Estimated liquidation price in decimal units, independent of event Oracle and execution prices. */
  estimatedLiquidationPrice: BigNumber | null;
  /** Availability of the estimated price. */
  liquidationPriceQuality: MobileSocialFeedLiquidationPriceQuality;
  /** Source time in milliseconds. */
  liquidationPriceAsOfMs: number | null;
  /** Signed funding in x18: remaining position while open, lifecycle cumulative when closed. */
  fundingPnl: BigNumber | null;
  /** Accounting scope of the funding amount. */
  fundingBasis: MobileSocialFeedFundingBasis;
  /** Funding availability. */
  fundingQuality: MobileSocialFeedPnlQuality;
  /** Funding source time in milliseconds. */
  fundingAsOfMs: number | null;
}

/** Full position card displayed above its historical timeline. */
export interface MobileSocialFeedPositionHistoryCard
  extends MobileSocialFeedPositionCard, MobileSocialFeedHistoryMetrics {
  /** Archive's fee-exclusive average exit price in decimal units. Null for open, pre-rollout or unpriced positions. */
  averageExitPrice: BigNumber | null;
}

/** Persisted action facts, independent of whether a feed item was published. */
export interface MobileSocialFeedPositionAction {
  /** Action UUID. */
  id: string;
  /** Lifecycle UUID. */
  positionId: string;
  /** Lifecycle action. */
  action: MobileSocialFeedAction;
  /** Position direction. */
  direction: MobileFeedTradePositionDirection;
  /** Historical margin mode; null for a Hyperliquid position until its margin mode has been observed. */
  marginMode: MobileFeedMarginMode | null;
  /** Quantity before the action, in x18. */
  quantityBefore: BigNumber;
  /** Quantity after the action, in x18. */
  quantityAfter: BigNumber;
  /** Executed quantity, in x18. */
  executedQuantity: BigNumber;
  /** Actual executed notional in x18; may be unknown for liquidation. */
  executedNotional: BigNumber | null;
  /** Actual execution price in decimal units. */
  averagePrice: BigNumber | null;
  /** Entry price before the action, in decimal units. */
  entryPriceBefore: BigNumber | null;
  /** Liquidation event Oracle price in decimal units. */
  liquidationOraclePrice: BigNumber | null;
  /** Liquidation Oracle-based notional in x18. */
  liquidationNotional: BigNumber | null;
  /** Signed realized trading PnL in x18, excluding ordinary fees and funding. */
  realizedPnlDelta: BigNumber | null;
  /** Historical effective leverage. */
  leverage: MobileSocialFeedLeverage;
  /** Leverage source time in milliseconds. */
  leverageAtMs: number | null;
  /** First event time in milliseconds. */
  firstEventAtMs: number;
  /** Last event time in milliseconds. */
  lastEventAtMs: number;
  /** Decimal-string version. */
  version: string;
}

/** Full published content appearing in a position timeline. */
export type MobileSocialFeedHistoryTake =
  | MobileSocialFeedTradeCard
  | MobileSocialFeedPost;

/** A historical action or authored take; preserve service ordering. */
export type MobileSocialFeedTimelineEntry =
  | {
      /** Action entry. */
      kind: 'action';
      /** Full action facts. */
      action: MobileSocialFeedPositionAction;
      /** Actually associated feed item, or null. */
      relatedItemId: string | null;
      /** Full published trade card, or null. */
      relatedTake: MobileSocialFeedTradeCard | null;
    }
  | {
      /** Published take entry. */
      kind: 'take';
      /** Full published content. */
      item: MobileSocialFeedHistoryTake;
    };

/** Trusted trading target; this hint does not authorize trading. */
export interface MobileSocialFeedTradingTarget {
  /** Lifecycle UUID. */
  positionId: string;
  /** Parent identity. */
  identitySubaccount: Hex;
  /** Actual trading subaccount, possibly isolated. */
  tradingSubaccount: Hex;
  /** Market product ID. */
  productId: number;
  /** Margin mode. */
  marginMode: MobileFeedMarginMode;
  /** Isolated name, or null for cross margin. */
  isoSubaccountName: string | null;
  /** Position direction. */
  direction: MobileFeedTradePositionDirection;
  /** Source time in milliseconds. */
  stateAsOfMs: number;
}

/** Viewing-account trading hints, not authenticated permissions. */
export interface MobileSocialFeedTradingContext {
  /** Market product ID. */
  productId: number;
  /** Suggested trade direction. */
  suggestedDirection: MobileFeedTradePositionDirection;
  /** Resolution of the viewing account's positions. */
  resolution: MobileSocialFeedTradingResolution;
  /** Trusted candidates. */
  candidates: MobileSocialFeedTradingTarget[];
  /** Unique candidate, or null. */
  viewerPositionId: string | null;
  /** Whether the selected account has a unique reducible position. */
  canReduce: boolean;
}

/** Historical candle; volume is a quantity, not a price. */
export interface MobileSocialFeedCandle {
  /** Candle start time in milliseconds. */
  timestampMs: number;
  /** Open price in decimal units. */
  open: BigNumber;
  /** High price in decimal units. */
  high: BigNumber;
  /** Low price in decimal units. */
  low: BigNumber;
  /** Close price in decimal units. */
  close: BigNumber;
  /** Base asset volume in x18. */
  volume: BigNumber;
}

/** Chart action marker with explicitly identified price basis. */
export interface MobileSocialFeedActionMarker {
  /** Action UUID. */
  actionId: string;
  /** Event time in milliseconds. */
  timestampMs: number;
  /** Price in decimal units; null does not remove the action. */
  price: BigNumber | null;
  /** Lifecycle action. */
  action: MobileSocialFeedAction;
  /** Direction. */
  direction: MobileFeedTradePositionDirection;
  /** Never substitute actual execution for a liquidation Oracle. */
  priceBasis: MobileSocialFeedActionPriceBasis;
}

/** Parameters for looking up a lifecycle UUID using its indexer position identity. */
export interface GetMobilePositionLookupParams {
  /** Position-owning subaccount. */
  subaccount: Subaccount;
  /** Market product ID. */
  productId: number;
  /** Position margin mode. */
  marginMode: MobileFeedMarginMode;
  /** Position direction. */
  direction: MobileFeedTradePositionDirection;
  /** Opening submission index; keep it as a decimal string to avoid precision loss. */
  openId: string;
}

/** Lifecycle UUID resolved from an indexer position identity. */
export interface MobilePositionLookup {
  /** Position lifecycle UUID, usable with position history and other position queries. */
  positionId: string;
}

/** Identifies a position to look up in a batch request. */
export interface GetMobilePositionLookupBatchKey extends Omit<
  GetMobilePositionLookupParams,
  'openId'
> {
  /**
   * Opening submission index as a decimal string.
   * Omit to look up the currently open position matching this key's subaccount,
   * productId, marginMode, and direction.
   */
  openId?: string;
}

/** Parameters for resolving 1–20 lifecycle keys in one unsigned request. */
export interface GetMobilePositionLookupBatchParams {
  /** Ordered keys; duplicate keys retain separate results. */
  keys: GetMobilePositionLookupBatchKey[];
  /** Shared non-isolated viewing account for private-owner reads; does not authenticate the caller. */
  viewAs?: Subaccount;
}

/** Canonical key echoed by a batch lookup, with its parent identity encoded as Hex32. */
export interface MobilePositionLookupBatchKey extends Omit<
  GetMobilePositionLookupBatchKey,
  'subaccount'
> {
  /** Complete non-isolated parent identity, as canonical hex. */
  subaccount: Hex;
}

/** An ordered batch entry; per-key failures remain values rather than rejecting the batch promise. */
export type MobilePositionLookupBatchResult = {
  /** Canonical key corresponding to this input slot. */
  key: MobilePositionLookupBatchKey;
} & (
  | (MobilePositionLookup & {
      /** This key resolved to a currently readable lifecycle UUID. */
      status: 'success';
    })
  | {
      /** This key failed while other keys may still have resolved. */
      status: 'failure';
      /** Service-provided error message for this key. */
      error: string;
      /** Numeric code, comparable with MOBILE_ERROR_CODES. */
      errorCode: number;
      /** Service operation that rejected this key. */
      requestType: MobileServerRequestType;
    }
);

/** Batch lookup outcomes in the same order and with the same length as the requested keys. */
export interface MobilePositionLookupBatch {
  /** One success or failure per input key, retaining duplicates. */
  results: MobilePositionLookupBatchResult[];
}

/** Parameters for listing the selected account's open position candidates. */
export interface GetMobileSelfFeedPositionsParams {
  /** Full non-isolated identity; selecting it is not authentication. */
  viewAs: Subaccount;
  /** Optional market filter. */
  productId?: number;
  /** Opaque cursor bound to the account and filters. */
  cursor?: string;
  /** Page size, 1-50; defaults to 20. */
  limit?: number;
}

/** Parameters for resolving a slash command against the selected account. */
export interface ResolveMobileFeedPositionParams {
  /** Required non-isolated viewing account. */
  viewAs: Subaccount;
  /** Original command, such as /position or /BTC; passed unchanged. */
  input: string;
  /** Optional market disambiguation. */
  productId?: number;
}

/** Parameters for resolving all trusted lifecycle segments of an order. */
export interface ResolveMobileFeedActionParams {
  /** Required order-owning identity; the caller need not own it to read. */
  viewAs: Subaccount;
  /** Order digest returned by trading. */
  orderDigest: Hex;
}

/** Parameters for atomic text, drawing, or combined publication. */
export interface MobileCreateFeedPostParams extends MobileSignedRequestParams {
  /** Author-scoped idempotency UUID; reuse unchanged for a retry. */
  clientRequestId: string;
  /** Lifecycle still held by the signed author. */
  positionId: string;
  /** Trusted action for a trading annotation; omit for an independent post. */
  actionId?: string;
  /** Original text, at most 2,000 code points; empty is allowed with a drawing. */
  text: string;
  /** At most ten mentions, with offsets into the original text. */
  mentions: MobileSocialFeedMentionParams[];
  /** Original JSON text, at most 256 KiB UTF-8; never reformatted by the SDK. */
  drawingDataJson?: string;
  /**
   * Up to nine distinct ready image UUIDs owned by the signer, in display order.
   * Omit or pass `[]` when none; order participates in the signature and idempotency hash.
   * Images alone are not enough — nonblank text or a valid drawing is still required.
   */
  imageIds?: string[];
  /**
   * Up to ten original HTTP/HTTPS URLs in display order, independent of the nine upload slots.
   * No whitespace or control characters. Omit or pass []; null is invalid. Preserve URL spelling,
   * order, and field presence for retries: omission and [] produce different signing hashes.
   */
  imageUrls?: string[];
  /**
   * Dimensions in the same order and length as imageUrls, excluding uploaded images; use null for
   * unknown entries. Each non-null entry contains only width and height. The field may be omitted,
   * but cannot be null. Preserve values, order, and field presence on retries: omission and [] differ
   * in the signature and idempotency hash, so an earlier request cannot be retried to add dimensions.
   */
  externalImageDimensions?: (MobileSocialFeedExternalImageDimensions | null)[];
}

/**
 * Direct multipart upload of one static JPEG/PNG (whole request ≤ 2 MiB including signature overhead).
 * The SDK hashes the bytes as Keccak256 for signing; the service verifies the received file matches.
 */
export interface MobileCreateFeedImageUploadParams extends MobileSignedRequestParams {
  /** Raw original file bytes; format is validated by the service. */
  fileBytes: Uint8Array;
}

/** Parameters for preparing a protected feed image request with a reading session. */
export interface GetMobileFeedImageRequestParams {
  /** Uploaded image path from {@link MobileSocialFeedUploadedImage.url} or thumbnail.url; load external URLs directly without session headers. */
  path: string;
  /** Reading session that fully delivered the parent item. */
  sessionId: string;
  /** Browser credential for that session. */
  viewerToken: string;
}

/** Parameters for fetching protected feed image bytes with a reading session. */
export type GetMobileFeedImageBytesParams = GetMobileFeedImageRequestParams;

/** URL and authentication headers for native image components or direct image reads. */
export interface MobileFeedImageRequest {
  /** Absolute image URL; pass as the native image source URI. */
  url: string;
  /** Original reading-session credentials required to access the image. */
  headers: Record<string, string>;
}

/** Parameters for first adding or replacing a drawing. Writes must be serialized by the caller. */
export interface MobileFeedChartDrawingParams extends MobileSignedRequestParams {
  /** Author-owned item UUID. */
  itemId: string;
  /** Complete original JSON text; false and zero are valid documents. */
  dataJson: string;
}

/** Parameters for reading a drawing with the original session or an independent account perspective. */
export interface GetMobileFeedChartDrawingParams extends MobileSocialFeedReadParams {
  /** Parent item UUID. */
  itemId: string;
  /** If supplied, the original viewerToken is required; independent reads omit both. */
  sessionId?: string;
}

/** Thread parameters; cursor, anchorReplyId, and anchorTipItemId are mutually exclusive. */
export type GetMobileFeedCommentsParams = MobileSocialFeedReadParams & {
  /** Root post or standalone Tip's public Feed UUID. */
  rootItemId: string;
  /** Top-level group count, 1-50; defaults to 20. Descendants do not consume the limit. */
  limit?: number;
  /** Reuse the original session and viewerToken when navigating or paging. */
  sessionId?: string;
} & (
    | {
        /** Forward or backward opaque cursor from the same session. */
        cursor?: string;
        /** Reply anchors cannot accompany a cursor. */
        anchorReplyId?: never;
        /** Tip anchors cannot accompany a cursor. */
        anchorTipItemId?: never;
      }
    | {
        /** An anchored or first page has no pagination cursor. */
        cursor?: never;
        /** Ordinary descendant or standalone-Tip reply; selects its complete top-level group. */
        anchorReplyId?: string;
        /** A reply anchor cannot accompany a Tip anchor. */
        anchorTipItemId?: never;
      }
    | {
        /** A Tip-anchored page has no pagination cursor. */
        cursor?: never;
        /** A Tip anchor cannot accompany a reply anchor. */
        anchorReplyId?: never;
        /** Tip's public Feed UUID in an original-post thread. */
        anchorTipItemId: string;
      }
  );

/** Parameters for posting a comment or reply with an optional owned position attachment. */
export interface MobileCreateFeedCommentParams extends MobileSignedRequestParams {
  /** Author-scoped idempotency UUID. */
  clientRequestId: string;
  /** Commentable root UUID. */
  rootItemId: string;
  /** Reply within the same thread; omit to reply to the root. */
  replyToItemId?: string;
  /** Nonblank original text, at most 1,000 Unicode code points. */
  text: string;
  /** At most ten mentions into the original text. */
  mentions: MobileSocialFeedMentionParams[];
  /** Position still held by the signed author; invalid attachment rejects the whole request. */
  attachedPositionId?: string;
  /**
   * Up to nine distinct ready image UUIDs owned by the signer, in display order.
   * Omit or pass `[]` when none; images cannot replace the required nonblank text.
   */
  imageIds?: string[];
  /**
   * Up to ten original HTTP/HTTPS URLs in display order, independent of the nine upload slots.
   * No whitespace or control characters. Omit or pass []; null is invalid. Preserve URL spelling,
   * order, and field presence for retries: omission and [] produce different signing hashes.
   */
  imageUrls?: string[];
  /**
   * Dimensions in the same order and length as imageUrls, excluding uploaded images; use null for
   * unknown entries. Each non-null entry contains only width and height. The field may be omitted,
   * but cannot be null. Preserve values, order, and field presence on retries: omission and [] differ
   * in the signature and idempotency hash, so an earlier request cannot be retried to add dimensions.
   */
  externalImageDimensions?: (MobileSocialFeedExternalImageDimensions | null)[];
}

/** Parameters for setting or cancelling a signed user's like. */
export interface MobileSetFeedLikeParams extends MobileSignedRequestParams {
  /** Readable, interactive item UUID. */
  itemId: string;
  /** Desired relationship state. */
  isLiked: boolean;
}

/**
 * Params for {@link MobileClient.attributeOrders}. The subaccount carried by {@link MobileSignedRequestParams}
 * is the trading subaccount that placed the orders.
 */
export interface MobileAttributeOrdersParams extends MobileSignedRequestParams {
  /** UUID of the post or trade card the orders were placed from. */
  itemId: string;
  /** Lowercase hex digests of the orders from one `place_orders` call, as it returns them: 1 to 50 distinct values. */
  orderDigests: string[];
}

/** Unsigned batch view report with optional viewer-bound seen tracking. */
export interface MobileRecordFeedViewsParams {
  /**
   * 1–50 canonical lowercase item UUIDs before deduplication. Posts, trade cards, comments, and replies
   * may be mixed. Same-request duplicates count once; repeating the request counts again.
   */
  itemIds: string[];
  /** Opaque viewer credential returned by a read session. Omit for counter-only reports. */
  viewerToken?: string;
}

/** Parameters for full position history, not just published feed items. */
export interface GetMobilePositionHistoryParams extends MobileSocialFeedReadParams {
  /** Lifecycle UUID. */
  positionId: string;
  /** Only published takes when true; defaults to false. */
  takesOnly?: boolean;
  /** Opaque history cursor; requires the original position session and viewerToken. */
  cursor?: string;
  /** Page size, 1-50; defaults to 20. */
  limit?: number;
  /** History session; do not substitute a feed session. */
  sessionId?: string;
}

/** Parameters for the most recent 500 actions, without pagination or authored content. */
export interface GetMobilePositionHistoryAllParams extends MobileSocialFeedReadParams {
  /** Lifecycle UUID. */
  positionId: string;
}

/** Parameters for published position thoughts containing both nonblank text and a saved drawing. */
export interface GetMobilePositionThoughtsParams extends MobileSocialFeedReadParams {
  /** Lifecycle UUID; reopening a position creates a different lifecycle. */
  positionId: string;
  /** Page size, 1-50; defaults to 20 and must remain unchanged across pages. */
  limit?: number;
  /** Original thoughts session; cannot be reused from history or feed queries. */
  sessionId?: string;
  /** Previous nextCursor; requires the original session and viewerToken. */
  cursor?: string;
}

/** Counts across the authorized position history. */
export interface MobileSocialFeedHistorySummary {
  /** Action count. */
  actionCount: number;
  /** Published take count. */
  takeCount: number;
}

/** Estimated liquidation price and its source time. */
export interface MobileSocialFeedEstimatedLiquidationLine {
  /** Decimal price. */
  price: BigNumber;
  /** Source time in milliseconds. */
  asOfMs: number;
}

/** Half-open chart range, preserved across pages. */
export interface MobileSocialFeedChartRange {
  /** Inclusive start in milliseconds. */
  fromMs: number;
  /** Exclusive end in milliseconds. */
  toMs: number;
}

/** Parameters for position candles and action markers. */
export interface GetMobilePositionChartParams extends MobileSocialFeedReadParams {
  /** Lifecycle UUID. */
  positionId: string;
  /** Original session, if reusing one; must be paired with viewerToken. */
  sessionId?: string;
  /** Candle interval. */
  interval: MobileSocialFeedChartInterval;
  /** Half-open time range; preserve it when paging. */
  range: MobileSocialFeedChartRange;
  /** Exclusive candle upper bound for subsequent pages. */
  beforeMs?: number;
  /** Candle count, 1-500; defaults to 200. */
  limit?: number;
}

/** Unsigned, page-scoped presence registration using the original reading credential. */
export interface MobilePositionPresenceParams {
  /** Lifecycle UUID authorized by the session. */
  positionId: string;
  /** Original reading session. */
  sessionId: string;
  /** Original browsing credential; determines visitor deduplication. */
  viewerToken: string;
  /** UUID generated per page, retained for that page's lifetime. */
  viewSessionId: string;
  /** Enter, renew, or leave the page. */
  state: MobileSocialFeedPresenceState;
  /** Self-reported display account: omission preserves it, null clears it. Not authentication. */
  watcherSubaccount?: Subaccount | null;
}

/** Parameters for read-only watcher counts; this query never registers presence. */
export interface GetMobilePositionWatchersParams {
  /** Lifecycle UUID. */
  positionId: string;
  /** Optional relationship perspective, not a watcher registration. */
  viewAs?: Subaccount;
}

/** Open position candidates for a selected identity. */
export interface MobileSocialFeedPositionsPage {
  /** Current candidates and eligibility hints. */
  positions: MobileSocialFeedPublishablePosition[];
  /** Next opaque cursor, or null. */
  nextCursor: string | null;
  /** Observation time in milliseconds. */
  asOfMs: number;
}

/** Position command result, including normal empty/unknown outcomes. */
export interface MobileSocialFeedPositionResolutionResult {
  /** Resolution outcome. */
  resolution: MobileSocialFeedPositionResolution;
  /** Resolved market, or null for an unknown or unconstrained market. */
  product: MobileSocialFeedMarket | null;
  /** Eligible open position candidates. */
  candidates: MobileSocialFeedPublishablePosition[];
  /** Explanation for no position or unknown market. */
  reason: MobileSocialFeedPositionResolutionReason | null;
}

/** Trusted order actions; pending is distinct from a source failure. */
export interface MobileSocialFeedActionResolutionResult {
  /** Requested order digest. */
  orderDigest: Hex;
  /** Ready when all currently confirmed segments have been projected. */
  resolution: MobileSocialFeedActionResolution;
  /** All trusted segments, or an empty array when pending. */
  actions: MobileSocialFeedActionCandidate[];
  /** Observation time in milliseconds. */
  asOfMs: number;
}

/** Readable drawing and parent display version; drawing data is already parsed. */
export interface MobileSocialFeedDrawingResult {
  /** Parent item UUID. */
  itemId: string;
  /** Current parent display version. */
  itemVersion: string;
  /** Null when the readable parent has no drawing. */
  drawing: MobileSocialFeedDrawing | null;
}

/** Saved drawing returned by successful creation or replacement. */
export interface MobileSocialFeedDrawingMutationResult {
  /** Parent item UUID. */
  itemId: string;
  /** Post-mutation parent display version. */
  itemVersion: string;
  /** Saved parsed drawing. */
  drawing: MobileSocialFeedDrawing;
}

/** Top-level comment and all readable descendants from the thread snapshot, without recursive groups. */
export interface MobileSocialFeedCommentGroup extends MobileSocialFeedReply {
  /** Flat descendants in server order: creation time ascending, then depth and UUID. Empty when none. */
  replies: MobileSocialFeedReply[];
}

/** Public Tip and its complete readable descendants within an original-post thread. */
export interface MobileSocialFeedTipCommentGroup extends MobileSocialFeedTip {
  /** Flat descendants in server order; groups never split across pages. */
  replies: MobileSocialFeedReply[];
}

/** Top-level Reply or Tip carrying its complete flat replies array, without an outer wrapper. */
export type MobileSocialFeedThreadGroup =
  | MobileSocialFeedCommentGroup
  | MobileSocialFeedTipCommentGroup;

/** Comment-group page, including both directions around an anchor at any depth. */
export interface MobileSocialFeedCommentsPage {
  /** Requested anchor, or null when reading without one. */
  anchorReplyId: string | null;
  /** Requested public Tip anchor, or null. */
  anchorTipItemId?: string | null;
  /** Complete groups in server rank/mixed order; never locally sort them or split a group. */
  comments: MobileSocialFeedThreadGroup[];
  /** All readable Tip items and replies in the thread snapshot, including descendants. */
  totalCount: number;
  /** All readable top-level Reply and Tip groups in the thread snapshot, not just this page. */
  topLevelCount: number;
  /** Forward cursor, or null. */
  nextCursor: string | null;
  /** Backward cursor, or null. */
  previousCursor: string | null;
  /** Original or newly created reading session. */
  readSession: MobileSocialFeedReadSession;
}

/** Atomic comment publication result. */
export interface MobileSocialFeedCommentResult {
  /** Published reply. */
  comment: MobileSocialFeedReply;
  /** Root reply count; original-post Tip groups are counted separately by thread reads. */
  rootCommentCount: number;
}

/** Authoritative post-mutation like state. */
export interface MobileSocialFeedLikeResult {
  /** Item UUID. */
  itemId: string;
  /** Desired applied state. */
  isLiked: boolean;
  /** Post-mutation count. */
  likeCount: number;
  /** Item display version. */
  version: string;
}

/** One order digest's attribution outcome. */
export interface MobileOrderAttributionResult {
  /** The requested digest, as lowercase hex. */
  orderDigest: Hex;
  status: MobileOrderAttributionStatus;
  /** Set only when `status` is `rejected`. */
  reason: MobileOrderAttributionRejectReason | null;
}

/** Attribution outcome of one `attribute_orders` request. */
export interface MobileAttributeOrdersResult {
  /** False when the attribution program is switched off; nothing is stored then. */
  isAccepted: boolean;
  /** One result per requested digest, in request order. */
  results: MobileOrderAttributionResult[];
}

/** Full position history and viewing-account trading hints. */
export interface MobileSocialFeedPositionHistory {
  /** Current position owner; never inferred from the viewer. */
  owner: MobileSocialFeedAuthor;
  /** Position and additional history metrics. */
  position: MobileSocialFeedPositionHistoryCard;
  /** Whole-history counts. */
  summary: MobileSocialFeedHistorySummary;
  /** Ordered actions and takes; no synthesized items. */
  timeline: MobileSocialFeedTimelineEntry[];
  /** Next cursor, or null. */
  nextCursor: string | null;
  /** Completeness, independent of whether any items were published. */
  historyQuality: MobileSocialFeedHistoryQuality;
  /** Position-mode session for navigation, updates, and statistics. */
  readSession: MobileSocialFeedReadSession;
  /** Hints only; actual trading requires authentication. */
  tradingContext: MobileSocialFeedTradingContext;
}

/** Candle page and event-price markers, independent of drawing data. */
export interface MobileSocialFeedPositionChart {
  /** Candles in descending timestamp order. */
  candles: MobileSocialFeedCandle[];
  /** Actions, retaining markers whose price is unknown. */
  actionMarkers: MobileSocialFeedActionMarker[];
  /** Estimated price, never substituted for execution or Oracle event prices. */
  estimatedLiquidationLine: MobileSocialFeedEstimatedLiquidationLine | null;
  /** Exclusive candle upper bound for the next page. */
  nextBeforeMs: number | null;
  /** Observation time in milliseconds. */
  asOfMs: number;
  /** Reliability of this response. */
  dataQuality: MobileSocialFeedChartDataQuality;
}

/** Current visitor count and self-reported public account previews. */
export interface MobileSocialFeedWatchers {
  /** Distinct active browsing credentials, not unique accounts. */
  watcherCount: number;
  /** Deduplicated self-reported accounts; may be fewer than watcherCount. */
  watcherPreview: MobileSocialFeedAuthor[];
  /** Observation time in milliseconds. */
  asOfMs: number;
}

/** Presence result; does not include an observation timestamp. */
export interface MobileSocialFeedPresence {
  /** Distinct active browsing credentials. */
  watcherCount: number;
  /** Self-reported account previews, not authenticated visitors. */
  watcherPreview: MobileSocialFeedAuthor[];
  /** Recommended heartbeat cadence in seconds. */
  heartbeatIntervalSeconds: number;
  /** Remaining lease lifetime in seconds. */
  expiresInSeconds: number;
}

/** Mention input, using the same structured subaccount convention as other signed SDK inputs. */
export interface MobileSocialFeedMentionParams extends Omit<
  MobileSocialFeedMention,
  'subaccount'
> {
  /** Mentioned identity; serialized to bytes32 for signing. */
  subaccount: Subaccount;
}

/** Published position thought with nonblank text and a complete saved drawing. */
export type MobileSocialFeedPositionThought = MobileSocialFeedHistoryTake & {
  /** Always true for this endpoint; uploaded or external images alone do not qualify. */
  hasAnalysis: true;
  /** Parsed current drawing; saved data does not necessarily contain visible strokes. */
  drawing: MobileSocialFeedDrawing;
};

/** Thoughts in descending drawing creation time and item UUID order; no 500-item total cap. */
export interface MobileSocialFeedPositionThoughtsPage {
  /** Complete content in server order; never reorder by display time. */
  items: MobileSocialFeedPositionThought[];
  /** Null only at the directory end; an empty page can still have a cursor. */
  nextCursor: string | null;
  /** Independent position session; newly published content requires a refresh. */
  readSession: MobileSocialFeedReadSession;
}

/**
 * Submits an already owner-signed cash withdrawal through Mobile, without executing it through Engine.
 * Reuse the original withdrawal, signature, business fields, and fee cap when recovering a lost response.
 * The outer Mobile authorization may use the owner's current linked signer; the withdrawal still requires
 * the owner and must name the same exact subaccount as this request's signing context.
 */
export interface MobileSubmitTipParams extends MobileSignedRequestParams {
  /** Exact recipient identity; the withdrawal must send to this subaccount's registered DDA. */
  recipientSubaccount: Subaccount;
  /** Original post UUID when tipping its author; omitted or null for a profile tip. */
  originPostId?: string | null;
  /** Unmodified optional message, at most 50 Unicode scalars; omitted is sent as null. */
  note?: string | null;
  /** Server-configured card background ID. */
  backgroundId: string;
  /** Controls public Feed publication independently of participant receipt access. */
  visibility: MobileTipVisibility;
  /**
   * Owner-signed WithdrawCollateralV2 values, as returned by Engine's payload builder. Amount is in native
   * product units; its nonce is the Engine wallet transaction nonce, separate from the Mobile auth nonce.
   * The SDK serializes these values but does not build, sign, or dispatch the withdrawal itself.
   * Use decimal strings or BigNumber for values beyond JavaScript's safe integer range.
   */
  withdrawal: EIP712WithdrawCollateralV2Values;
  /** Existing owner signature over the exact withdrawal; passed through without normalization. */
  withdrawalSignature: string;
  /**
   * Highest fee explicitly confirmed by the user, as a non-negative integer in x18 units. Zero authorizes
   * only a free withdrawal. Never increase this cap automatically after a timeout or lost response.
   * Pass a decimal string or BigNumber for values beyond JavaScript's safe integer range.
   */
  maxFeeX18: BigNumberish;
  /**
   * Current failed Tip version explicitly reconfirmed after processingReason FEE_TOO_LOW. Omit for initial
   * submission and ordinary recovery; reconfirmation changes the cap, not the original withdrawal.
   */
  expectedVersion?: string;
}

/**
 * Params for {@link MobileClient.sendTip}, which builds a new owner-signed withdrawal before submission.
 * Signing context is explicit, as with other Mobile methods. An optional nonce authenticates only the
 * outer Mobile request; the Engine withdrawal obtains its own transaction nonce.
 */
export interface MobileSendTipParams extends Omit<
  MobileSubmitTipParams,
  'withdrawal' | 'withdrawalSignature' | 'expectedVersion'
> {
  /** Net recipient amount in native USDT0 units (six decimals), excluding the confirmed fee. */
  amount: BigNumberish;
}

/** Gateway outcome attached to a durable Tip, including a rejected or unknown execute attempt. */
export interface MobileTipGatewayResult {
  /** Authoritative Gateway outcome; a rejected attempt can coexist with a Tip requiring review. */
  status: MobileTipGatewayStatus;
  /** Preserved Engine error code for a rejected attempt; null when no explicit Gateway error is known. */
  errorCode: number | null;
  /** Engine error name corresponding to errorCode, or null. */
  errorName: string | null;
}

/**
 * Durable submission state, returned in the Mobile success envelope even after an explicit Gateway reject.
 * Only failed with processingReason FEE_TOO_LOW permits offering a newly confirmed fee cap.
 */
export interface MobileSubmitTipResult {
  /** Server-issued lifecycle UUID; retain it for recovery and participant details. */
  tipId: string;
  /** Business progress independent of HTTP and Mobile transport success. */
  tipStatus: MobileTipStatus;
  /** Exact optimistic-concurrency version; never convert to a JavaScript number. */
  version: string;
  /** Original admission time in UTC milliseconds; remains fixed throughout recovery. */
  submittedAtMs: number;
  /** Latest known execute outcome; does not independently authorize a fee retry. */
  gateway: MobileTipGatewayResult;
  /** Open-ended recovery or failure reason supplied by the server, or null when none is recorded. */
  processingReason: string | null;
}

/** Annotates an Indexer collateral page without replacing its pagination. */
export interface GetMobileTipCollateralMappingsParams extends MobileSignedRequestParams {
  /** Exact source identity, belonging to the outer sender's wallet. */
  subaccount: Subaccount;
  /** Non-negative integer source asset product ID. */
  productId: number;
  /** Source collateral-history direction. */
  direction: MobileTipCollateralDirection;
  /**
   * One to one hundred distinct canonical unsigned 64-bit decimal indices, sent unchanged.
   * The server rejects invalid or repeated indices with INVALID_TIP_REQUEST.
   */
  submissionIndices: string[];
}

/** Verified or pending attribution of one Indexer collateral submission. */
export interface MobileTipCollateralMapping {
  /**
   * Exact source identity retained as bytes32 Hex for collateral-attribution correlation keys.
   * Compare with subaccountToHex(request.subaccount) or subaccountToHex(indexerEvent),
   * or decode with subaccountFromHex when a structured identity is needed.
   */
  subaccount: Hex;
  /** Source asset product ID. */
  productId: number;
  /** Source collateral direction. */
  direction: MobileTipCollateralDirection;
  /** Exact unsigned 64-bit submission index; never convert to a JavaScript number. */
  submissionIdx: string;
  /** Finality of the attribution, independent of any known principal. */
  mappingState: MobileTipMappingState;
  /** Ordinary-versus-Tip attribution; pending does not mean a zero Tip contribution. */
  classification: MobileTipCollateralClassification;
  /** Verified deposit principal in x18 units; null when unknown or for withdrawals. */
  depositTotal: BigNumber | null;
  /** Tip contribution in x18 units, or null while unknown; a known zero remains zero. */
  tipTotal: BigNumber | null;
  /** Ordinary remainder in x18 units; null when unknown or for withdrawals. */
  ordinaryAmount: BigNumber | null;
}

/** Annotations for the requested Indexer indices, including partial pending results. */
export interface MobileTipCollateralMappings {
  /** One annotation per requested index, in server order. */
  mappings: MobileTipCollateralMapping[];
}

/** Parameters for a participant-only Tip detail read; reading does not acknowledge the receipt. */
export interface GetMobileTipDetailParams extends MobileSignedRequestParams {
  /** Payment record UUID, distinct from a public Feed item UUID. */
  tipId: string;
}

/** Parameters for wallet Tip activity with server ordering and opaque cursor pagination. */
export interface GetMobileTipsHistoryParams extends MobileSignedRequestParams {
  /** Outgoing, verified incoming, or both; omitted uses all. */
  direction?: MobileTipsHistoryDirection;
  /**
   * Participating subaccount within the signing wallet, or null/omitted for the default scope.
   * Owners default to wallet-wide history; linked signers default to the outer sender subaccount.
   */
  subaccount?: Subaccount | null;
  /** Opaque cursor for the same wallet, chain, filters, and effective subaccount scope. */
  cursor?: string | null;
  /** Page size, 1–50; null or omitted uses the server default of 20. */
  limit?: number | null;
}

/** Parameters for unread verified receipt cards; reading does not mark them as seen. */
export interface GetMobileReceivedTipsParams extends MobileSignedRequestParams {
  /** Opaque cursor for the same wallet and effective signer scope. */
  cursor?: string | null;
  /** Page size, 1–50; null or omitted uses the server default of 10. */
  limit?: number | null;
}

/** Explicit recipient acknowledgment, independent of notification acknowledgments. */
export interface MobileMarkTipsSeenParams extends MobileSignedRequestParams {
  /**
   * One to fifty payment UUIDs. The server deduplicates and authorizes the entire batch atomically,
   * recording its first seen time; a missing, inaccessible, or uncredited Tip rejects the whole batch.
   */
  tipIds: string[];
}

/** Required identity and nullable public profile fields for a Tip participant. */
export interface MobileTipParticipant {
  /** Exact participant subaccount decoded from the required bytes32 identity. */
  subaccount: Subaccount;
  /** Public display name, or null when unavailable. */
  displayName: string | null;
  /** Public avatar URL, or null when unavailable. */
  avatarUrl: string | null;
}

/** Sender-only cost display, preserving unknown actual amounts independently of the confirmed cap. */
export interface MobileTipSenderCost {
  /** Highest explicitly approved execution fee in integer x18 units. */
  maxFee: BigNumber;
  /** Verified execution fee in integer x18 units, or null while unknown. */
  actualFee: BigNumber | null;
  /** Verified net amount plus fee in integer x18 units, or null while unknown. */
  actualTotal: BigNumber | null;
  /** Display fee in integer x18 units, interpreted according to feeBasis. */
  displayFee: BigNumber;
  /** Display total in integer x18 units, interpreted according to feeBasis. */
  displayTotal: BigNumber;
  /**
   * Execution cap, verified actual values, or confirmed non-execution after termination.
   * not_executed reports zero actual/display amounts; review_required alone does not imply it.
   */
  feeBasis: MobileTipFeeBasis;
}

/** Participant history fields, without the detail response's fee breakdown. */
export interface MobileTipHistoryCommon {
  /** Payment record UUID. */
  tipId: string;
  /** Current business state, retaining verified credit history through review. */
  tipStatus: MobileTipStatus;
  /** Sending participant. */
  sender: MobileTipParticipant;
  /** Receiving participant. */
  recipient: MobileTipParticipant;
  /** Source asset product ID. */
  productId: number;
  /** Net payment amount in integer x18 units. */
  netAmount: BigNumber;
  /** Public Feed publication preference. */
  visibility: MobileTipVisibility;
  /** Unmodified message, or null. */
  note: string | null;
  /** Original admission time in UTC milliseconds. */
  submittedAtMs: number;
  /** Verified credit time in UTC milliseconds, or null. */
  creditedAtMs: number | null;
  /** Exact withdrawal submission index, or null. */
  withdrawalSubmissionIdx: string | null;
  /** Exact recipient deposit submission index, or null. */
  depositSubmissionIdx: string | null;
}

/** Participant detail shared by both roles; verified credit history survives later review. */
export interface MobileTipDetailCommon extends MobileTipHistoryCommon {
  /** Exact optimistic-concurrency version; never convert to a JavaScript number. */
  version: string;
  /** Catalog background identifier fixed at admission. */
  backgroundId: string;
  /** Opaque catalog version fixed at admission. */
  backgroundVersion: string;
  /** Saved original-post UUID, or null for a profile Tip. */
  originPostId: string | null;
  /** Current original-post readability, or null when no reference exists. */
  originAvailability: MobileTipOriginAvailability | null;
  /** Public Feed item UUID while readable, otherwise null. */
  feedItemId: string | null;
}

/** Sender detail with private fee and execution facts; recipient seen state is omitted. */
export interface MobileSenderTipDetail extends MobileTipDetailCommon {
  /** Sender perspective. */
  role: 'sender';
  /** Sender-only fee breakdown. */
  senderCost: MobileTipSenderCost;
  /** Latest known Gateway outcome, independent of verified recipient credit. */
  gateway: MobileTipGatewayResult;
  /** Open-ended processing reason, or null when none is recorded. */
  processingReason: string | null;
}

/** Recipient detail after verified credit, without private sender execution facts. */
export interface MobileRecipientTipDetail extends MobileTipDetailCommon {
  /** Recipient perspective. */
  role: 'recipient';
  /** First explicit acknowledgment time in UTC milliseconds, or null while unread. */
  seenAt: number | null;
}

/** Role-discriminated participant detail returned without changing read state. */
export type MobileTipDetail = MobileSenderTipDetail | MobileRecipientTipDetail;

/** Outgoing history row without recipient read state. */
export interface MobileSenderTipHistoryRow extends MobileTipHistoryCommon {
  /** Sender perspective. */
  role: 'sender';
}

/** Verified incoming history row with recipient read state. */
export interface MobileRecipientTipHistoryRow extends MobileTipHistoryCommon {
  /** Recipient perspective. */
  role: 'recipient';
  /** First acknowledgment time in UTC milliseconds, or null while unread. */
  seenAt: number | null;
}

/** Role-specific participant history row. */
export type MobileTipHistoryRow =
  | MobileSenderTipHistoryRow
  | MobileRecipientTipHistoryRow;

/** Participant Tip activity in the server's timestamp and UUID ordering. */
export interface MobileTipsHistoryPage {
  /** Rows in server order; outgoing rows use admission time, incoming rows use verified credit time. */
  tips: MobileTipHistoryRow[];
  /** Opaque next cursor, or null when pagination is complete. */
  nextCursor: string | null;
}

/** Unread verified receipt card, which remains eligible after credit enters review. */
export interface MobileReceivedTipCard {
  /** Payment record UUID. */
  tipId: string;
  /** Sending participant. */
  sender: MobileTipParticipant;
  /** Verified net payment amount in integer x18 units. */
  netAmount: BigNumber;
  /** Unmodified message, or null. */
  note: string | null;
  /** Catalog background identifier fixed at admission. */
  backgroundId: string;
  /** Opaque catalog version fixed at admission. */
  backgroundVersion: string;
  /** Verified credit time in UTC milliseconds. */
  creditedAtMs: number;
  /** Always null; reads and preloads do not acknowledge this receipt. */
  seenAt: null;
}

/** Unread receipts in the server's ascending verified credit time and UUID ordering. */
export interface MobileReceivedTipsPage {
  /** Receipt cards in server order; acknowledging them requires an explicit markTipsSeen call. */
  tips: MobileReceivedTipCard[];
  /** Opaque next cursor, or null when pagination is complete. */
  nextCursor: string | null;
}

/** SIWE domain and URI. The pair must be on the service allowlist, and `domain` must be `host[:port]` of `uri`. */
export interface MobileAuthOrigin {
  /** SIWE domain, e.g. `purps.app`. */
  domain: string;
  /** SIWE URI, e.g. `https://purps.app`. Browsers must use their own `Origin`. */
  uri: string;
}

/**
 * What a Login Session acts for: a wallet, which only the owner may sign in for, or one bytes32 subaccount,
 * which the owner or its linked signer may sign in for.
 */
export type MobileLoginSessionTarget =
  | {
      /** Wallet for a wallet-wide owner session. */
      wallet: Address;
      /** Not set for a wallet target. */
      sender?: undefined;
    }
  | {
      /** Bytes32 subaccount for a subaccount-bound session. */
      sender: Hex;
      /** Not set for a subaccount target. */
      wallet?: undefined;
    };

/**
 * Params for {@link MobileClient.getAuthNonce}.
 */
export type GetMobileAuthNonceParams = MobileAuthOrigin &
  MobileLoginSessionTarget;

/**
 * Single-use SIWE nonce, valid for 90 seconds.
 */
export interface MobileAuthNonce {
  /** Nonce for the SIWE `Nonce` line. */
  nonce: string;
  /** Server time for the SIWE `Issued At` line. Copy it unchanged; a device clock ahead of the server fails. */
  issuedAt: string;
  /** Server time for the SIWE `Expiration Time` line. Copy it unchanged. */
  expiresAt: string;
  /** `issuedAt` in Unix milliseconds. */
  issuedAtMs: number;
  /** `expiresAt` in Unix milliseconds. */
  expiresAtMs: number;
  /** Chain ID for the SIWE `Chain ID` line. */
  chainId: number;
  /** Lowercase resource URN the message must name. */
  resource: string;
}

/**
 * Params for {@link buildMobileSiweMessage}.
 */
export type MobileSiweMessageParams = MobileAuthOrigin &
  MobileLoginSessionTarget & {
    /** Signer address; the message carries it EIP-55 checksummed. */
    address: Address;
    /** Chain ID from the nonce response. */
    chainId: number;
    /** Nonce from the nonce response. */
    nonce: string;
    /** `issuedAt` from the nonce response, unchanged. */
    issuedAt: string;
    /** `expiresAt` from the nonce response, unchanged. */
    expirationTime: string;
    /** Statement shown to the user. Defaults to {@link MOBILE_SIWE_STATEMENT}. */
    statement?: string;
  };

/**
 * Params for {@link MobileClient.verifyAuth}.
 */
export interface MobileVerifyAuthParams {
  /** SIWE message exactly as signed. */
  message: string;
  /** EIP-191 `personal_sign` signature of `message`. */
  signature: Hex;
}

/**
 * Params for {@link MobileClient.login}. A `wallet` scope is signed by the owner wallet and authorizes any
 * non-isolated subaccount of it. A `subaccount` scope is signed by the chosen `signer` and authorizes only that
 * subaccount.
 */
export type MobileLoginParams = MobileAuthOrigin & {
  /** Statement shown to the user. Defaults to {@link MOBILE_SIWE_STATEMENT}. */
  statement?: string;
} & (
    | {
        /** Wallet-wide owner session for the configured wallet. */
        scope: 'wallet';
      }
    | ({
        /** Session bound to one subaccount. */
        scope: 'subaccount';
        /**
         * Who signs the SIWE message: the owner wallet or the client's linked signer. Throws
         * `WalletNotProvidedError` when that signer is not set, so a missing linked signer never falls back to
         * a wallet prompt.
         */
        signer: 'owner' | 'linkedSigner';
      } & Subaccount)
  );

/**
 * Login Session metadata.
 */
export interface MobileLoginSessionMetadata {
  /** Login Session UUID. */
  id: string;
  /** Owning wallet, lowercase. */
  wallet: Address;
  /** Wallet-wide owner session, or a session bound to one subaccount. */
  scope: 'wallet' | 'subaccount';
  /** Bound bytes32 subaccount for a `subaccount` scope, otherwise null. */
  subaccount: Hex | null;
  /** SIWE signer, lowercase. */
  signer: Address;
  /** Whether the signer is the wallet owner or its linked signer. */
  signerKind: 'owner' | 'linked';
  /** Chain ID the session was created on. */
  chainId: number;
  /** Creation time in Unix milliseconds. */
  createdAtMs: number;
  /** Last refresh time in Unix milliseconds. */
  lastRefreshedAtMs: number;
  /** End of the sliding 90-day refresh window in Unix milliseconds. */
  expiresAtMs: number;
}

/**
 * Tokens and metadata of a Login Session, as returned by {@link MobileClient.login}.
 */
export interface MobileLoginSession {
  /** Short-lived access token sent as `Authorization: Bearer`. */
  accessToken: string;
  /** Access token expiry in Unix milliseconds, by the server clock. */
  accessTokenExpiresAtMs: number;
  /** Refresh token. Every refresh rotates it, so store the new one. */
  refreshToken: string;
  /** Refresh token expiry in Unix milliseconds, by the server clock. */
  refreshTokenExpiresAtMs: number;
  /** Session the tokens belong to. */
  session: MobileLoginSessionMetadata;
}

/**
 * How the client reads the app's Login Session. The app stores, refreshes and signs out the session; the client
 * only reads it and holds no auth state.
 */
export interface MobileLoginSessionOpts {
  /**
   * Read once per signed request. A session that covers the request's subaccount sends it with
   * `Authorization: Bearer`; otherwise the request is signed. Load the session before the first request that
   * should use it, since the read is synchronous.
   */
  getSession: () => MobileLoginSession | undefined;
  /**
   * Called once when the service refuses a request's access token, with the client that sent the request, so the
   * app can call `refreshAuth` on it. The client then reads `getSession` again and resends the request if the
   * access token changed. Concurrent calls need no coordination: within 60 seconds of a rotation the service
   * answers the old refresh token with the same new one.
   */
  refreshSession?: (mobileClient: MobileClient) => Promise<void>;
}
