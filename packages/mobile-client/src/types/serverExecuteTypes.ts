import { Hex } from 'viem';
import {
  MobileServerFailureResponse,
  MobileServerSuccessResponse,
} from './serverBaseTypes';
import {
  MobileOrderAttributionRejectReason,
  MobileOrderAttributionStatus,
  MobileServerCreatorClaim,
  MobileServerSocialFeedAuthor,
  MobileServerSocialFeedDrawing,
  MobileServerSocialFeedItem,
  MobileServerSocialFeedReply,
  MobileServerSocialFeedUploadedImage,
  MobileServerTipGatewayResult,
  MobileTipStatus,
} from './serverModelTypes';
import { MobileServerNotificationSettingsV2Response } from './serverQueryTypes';
import {
  MobileServerExecuteRequestType,
  MobileServerPublicExecuteRequestByType,
  MobileServerPublicExecuteRequestType,
} from './serverRequestTypes';

/**
 * Unsigned `public_execute` request body: a `type` discriminant flattened with its params, mirroring
 * {@link MobileServerPublicQueryRequest}.
 */
export type MobileServerPublicExecuteRequest<
  T extends MobileServerPublicExecuteRequestType =
    MobileServerPublicExecuteRequestType,
> = {
  [K in MobileServerPublicExecuteRequestType]: {
    type: K;
  } & MobileServerPublicExecuteRequestByType[K];
}[T];

/**
 * Payload the `set_follow` execute returns alongside the success envelope. The mutation and the count commit
 * in one database transaction, so these are the authoritative post-mutation values — prefer them over
 * re-reading, and note that overlapping toggles for the same pair can respond out of arrival order.
 */
export interface MobileServerFollowMutationResponse {
  is_following: boolean;
  /** The *target's* follower count after the mutation, not the sender's. */
  follower_count: number;
}

/**
 * One target's post-commit state in a `set_follow_batch` response.
 */
export interface MobileServerFollowBatchResultItem {
  /** The requested target, as lowercase hex. */
  subaccount: Hex;
  is_following: boolean;
  /** The *target's* follower count after the batch, not the sender's. */
  follower_count: number;
}

/**
 * Payload the `set_follow_batch` execute returns alongside the success envelope: one result per target, in
 * request order. Every write and count runs in one database transaction, so the batch either fully applies or
 * changes nothing, and these values are authoritative post-commit state.
 */
export interface MobileServerFollowBatchResponse {
  results: MobileServerFollowBatchResultItem[];
}

/**
 * Payload of an execute route that returns nothing beyond the success discriminant. Spelled `Record<never,
 * never>` rather than `Record<string, never>` because the latter's index signature would collapse `status` to
 * `never` when intersected with the success envelope.
 */
export type MobileServerEmptyExecuteResponse = Record<never, never>;

/**
 * Temporary upload grant returned by `create_avatar_upload`; publishing requires a subsequent `set_avatar`.
 */
export interface MobileServerAvatarUploadResponse {
  /** Server-owned staging object key. */
  upload_key: string;
  /** Short-lived signed PUT URL. */
  upload_url: string;
  /** Headers required by the signed PUT. */
  headers: Record<string, string>;
  /** Upload URL lifetime in seconds from issuance. */
  expires_in_seconds: number;
}

/** Ready image returned by a direct multipart upload. */
export interface MobileServerSocialFeedImageUploadResponse {
  /** Ready image metadata, including original and thumbnail paths. */
  image: MobileServerSocialFeedUploadedImage;
}

/** Durable business result returned after Mobile admits a signed Tip submission or recovers its replay. */
export interface MobileServerSubmitTipResponse {
  /** Server-issued Tip UUID, including after a Gateway rejection. */
  tip_id: string;
  /** Business progress independent of the successful Mobile envelope. */
  tip_status: MobileTipStatus;
  /** Exact concurrency version used when explicitly reconfirming a fee rejection. */
  version: string;
  /** Original admission timestamp in UTC milliseconds. */
  submitted_at_ms: number;
  /** Latest Gateway attempt outcome. */
  gateway: MobileServerTipGatewayResult;
  /** Open-ended recovery or failure reason; null when none is recorded. */
  processing_reason: string | null;
}

/** Admitted, replayed or already open creator Payout Claim. */
export interface MobileServerClaimCreatorEarningsResponse {
  claim: MobileServerCreatorClaim;
}

/** Link between a tracked Hyperliquid profile and the claiming Purps account. */
export interface MobileServerClaimHyperliquidProfileResponse {
  /** The tracked profile's subaccount ID, which does not contain the wallet. */
  tracked_subaccount: Hex;
  /** The claiming Identity Subaccount, equal to the request's `sender`. */
  purps_subaccount: Hex;
  /** False when the same link already existed. */
  created: boolean;
}

/**
 * Success payloads for each signed `execute`, keyed by request `type`. Mutations return either the success
 * envelope alone or authoritative post-commit state; avatar upload creation returns a temporary grant.
 */
export interface MobileServerExecuteResponseByType {
  /** Atomic Tip receipt acknowledgement returns only status. */
  mark_tips_seen: MobileServerEmptyExecuteResponse;
  /** Atomic notification acknowledgement returns only status. */
  mark_notifications_seen: MobileServerEmptyExecuteResponse;
  /** Durable submission state, including admitted attempts rejected by Gateway. */
  submit_tip: MobileServerSubmitTipResponse;
  /** Capability-aware device registration returns only status. */
  register_expo_token_v2: MobileServerEmptyExecuteResponse;
  /** Re-query subscriptions after success to obtain the new revision. */
  update_notification_subscriptions: MobileServerEmptyExecuteResponse;
  /** Atomic event recording returns only status. */
  record_product_events: MobileServerEmptyExecuteResponse;
  /** Published or idempotently recovered item. */
  create_feed_post: MobileServerSocialFeedPostResponse;
  /** Atomically published reply and updated count. */
  create_feed_comment: MobileServerSocialFeedCommentResponse;
  /** Direct post-image upload; the image is ready immediately. */
  create_feed_post_image_uploads: MobileServerSocialFeedImageUploadResponse;
  /** Direct comment-image upload; the image is ready immediately. */
  create_feed_comment_image_uploads: MobileServerSocialFeedImageUploadResponse;
  /** First attached drawing. */
  create_feed_chart_drawing: MobileServerSocialFeedDrawingMutationResponse;
  /** Replaced or idempotently recovered drawing. */
  update_feed_chart_drawing: MobileServerSocialFeedDrawingMutationResponse;
  /** Post-mutation like state. */
  set_feed_like: MobileServerSocialFeedLikeResponse;
  /** Per-digest attribution outcome. */
  attribute_orders: MobileServerAttributeOrdersResponse;
  /** Bio writes return only the success envelope. */
  set_bio: MobileServerEmptyExecuteResponse;
  /** Avatar writes return only the success envelope. */
  set_avatar: MobileServerEmptyExecuteResponse;
  /** Temporary upload grant; publishing requires a subsequent set_avatar call. */
  create_avatar_upload: MobileServerAvatarUploadResponse;
  set_username: MobileServerEmptyExecuteResponse;
  set_private_mode: MobileServerEmptyExecuteResponse;
  register_expo_token: MobileServerEmptyExecuteResponse;
  set_follow: MobileServerFollowMutationResponse;
  set_follow_batch: MobileServerFollowBatchResponse;
  /** The admitted claim, or the sender's already open one. */
  claim_creator_earnings: MobileServerClaimCreatorEarningsResponse;
  /** The link between the tracked profile and the sender, new or already existing. */
  claim_hyperliquid_profile: MobileServerClaimHyperliquidProfileResponse;
}

/**
 * Full success response for a signed `execute`: the {@link MobileServerSuccessResponse} envelope with the
 * route's payload inlined alongside `status`, matching how the query routes inline theirs.
 */
export type MobileServerExecuteSuccessResponse<
  T extends MobileServerExecuteRequestType = MobileServerExecuteRequestType,
> = MobileServerSuccessResponse & MobileServerExecuteResponseByType[T];

/**
 * Discriminated `execute` result union used at the transport boundary, before the envelope is narrowed.
 */
export type MobileServerExecuteResult =
  | MobileServerSuccessResponse
  | MobileServerFailureResponse;

/** Atomic publication success; unlike feed_item, this does not issue a read session. */
export interface MobileServerSocialFeedPostResponse {
  /** Published item. */
  item: MobileServerSocialFeedItem;
}

/** Atomic reply publication and authoritative root count. */
export interface MobileServerSocialFeedCommentResponse {
  /** Published reply. */
  comment: MobileServerSocialFeedReply;
  /** Post-commit root count. */
  root_comment_count: number;
}

/** Successful drawing mutation always returns a saved drawing. */
export interface MobileServerSocialFeedDrawingMutationResponse {
  /** Parent UUID. */
  item_id: string;
  /** Display version. */
  item_version: string;
  /** Saved parsed drawing. */
  drawing: MobileServerSocialFeedDrawing;
}

/** Authoritative like state after the mutation. */
export interface MobileServerSocialFeedLikeResponse {
  /** Item UUID. */
  item_id: string;
  /** Applied relationship state. */
  is_liked: boolean;
  /** Post-mutation count. */
  like_count: number;
  /** Display version. */
  version: string;
}

/** One order digest's attribution outcome. */
export interface MobileServerOrderAttributionResult {
  /** The requested digest, as lowercase hex. */
  order_digest: Hex;
  status: MobileOrderAttributionStatus;
  /** Omitted unless `status` is `rejected`. */
  reason?: MobileOrderAttributionRejectReason;
}

/** `accepted` is false when the attribution program is switched off; nothing is stored then. */
export interface MobileServerAttributeOrdersResponse {
  accepted: boolean;
  /** One result per requested digest, in request order. */
  results: MobileServerOrderAttributionResult[];
}

/** Page lease result; this response does not carry as_of_ms. */
export interface MobileServerSocialFeedPresenceResponse {
  /** Active visitor count. */
  watcher_count: number;
  /** Self-reported public account previews. */
  watcher_preview: MobileServerSocialFeedAuthor[];
  /** Recommended heartbeat interval. */
  heartbeat_interval_seconds: number;
  /** Lease lifetime, bounded by the reading session. */
  expires_in_seconds: number;
}

/** Response payloads for unsigned writes. */
export interface MobileServerPublicExecuteResponseByType {
  /** Saved document, including the advanced settings revision. */
  update_notification_settings_v2: MobileServerNotificationSettingsV2Response;
  /** Token removal returns only the success envelope. */
  unregister_expo_token: MobileServerEmptyExecuteResponse;
  /** Preference updates return only the success envelope. */
  update_preferences: MobileServerEmptyExecuteResponse;
  /** Batch views return only status; no per-target result or count. */
  record_feed_views: MobileServerEmptyExecuteResponse;
  /** Page lease result. */
  position_presence: MobileServerSocialFeedPresenceResponse;
}

/** Full success response for an unsigned write. */
export type MobileServerPublicExecuteSuccessResponse<
  T extends MobileServerPublicExecuteRequestType =
    MobileServerPublicExecuteRequestType,
> = MobileServerSuccessResponse & MobileServerPublicExecuteResponseByType[T];
