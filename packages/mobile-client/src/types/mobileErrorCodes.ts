import { NADO_ERROR_CODES } from '@nadohq/shared';

/**
 * Numeric error codes returned by the mobile service API. Identity codes (61xx), notification codes (62xx),
 * feed codes (63xx), attribution codes (65xx), Tip codes (67xx), tracked trader codes (68xx), and Login Session
 * codes (69xx) are mobile-specific. Other codes come from the backend's common error enum, inlined via spread from
 * {@link NADO_ERROR_CODES}.
 */
export const MOBILE_ERROR_CODES = {
  ...NADO_ERROR_CODES,
  INVALID_DISPLAY_NAME: 6100,
  USERNAME_UNAVAILABLE: 6101,
  INVALID_IDENTITY_TARGET: 6104,
  /** Another identity write for the subaccount committed with a later nonce. Re-read before retrying. */
  STALE_IDENTITY_UPDATE: 6105,
  PROFILE_NOT_FOUND: 6106,
  /** Profiles lookup is empty, holds duplicates, or exceeds the batch maximum. Do not retry unchanged. */
  INVALID_PROFILES_REQUEST: 6107,
  /**
   * Profile search query is outside the username alphabet or length, or its limit is out of range. Do not
   * retry unchanged.
   */
  INVALID_PROFILE_SEARCH_REQUEST: 6108,
  /**
   * Profile search cursor is malformed, oversized, or was issued for a different query. Restart from
   * `cursor: undefined`.
   */
  INVALID_PROFILE_SEARCH_CURSOR: 6109,
  /** Follow mutation names the same source and target, or an isolated participant. Do not retry unchanged. */
  INVALID_FOLLOW_TARGET: 6110,
  /** Signed follower is not yet in the canonical Query DB subaccount index. Retry after index catch-up. */
  FOLLOWER_NOT_ELIGIBLE: 6111,
  /** Follow target is not yet in the canonical Query DB subaccount index. Refresh after a new record. */
  FOLLOWING_NOT_FOUND: 6112,
  /** Follow list cursor is malformed or bound to a different list request. Restart from `cursor: null`. */
  INVALID_FOLLOW_CURSOR: 6113,
  /** A follow list or followed-by limit is outside its accepted range. Fix it; do not retry unchanged. */
  INVALID_FOLLOW_LIMIT: 6114,
  /** Biography exceeds the maximum length or contains a null character. */
  INVALID_BIO: 6115,
  /** Invalid preset, upload size, staging key, or image. Correct the selection before retrying. */
  INVALID_AVATAR: 6116,
  /** Follow batch is empty, holds duplicates, or exceeds the batch maximum. Do not retry unchanged. */
  INVALID_FOLLOW_BATCH: 6117,
  INVALID_EXPO_TOKEN: 6200,
  INVALID_DEVICE_METADATA: 6201,
  INVALID_PREFERENCES: 6202,
  /** Settings or subscription revision is stale. Read the resource again before retrying. */
  NOTIFICATION_REVISION_CONFLICT: 6203,
  /** Invalid subscription operation, inbox parameters, event batch, timestamp, or notification ownership. */
  INVALID_NOTIFICATION_REQUEST: 6204,
  /** Wallet already has the maximum number of active device registrations. */
  NOTIFICATION_DEVICE_LIMIT: 6205,
  /** Feed filters are invalid. Fix the request before retrying. */
  INVALID_FEED_FILTER: 6300,
  /** Feed cursor is malformed or bound to a different filter. Discard it and restart from the first page. */
  INVALID_FEED_CURSOR: 6301,
  /** Drawing JSON, outer value, storage representation, or nonce is invalid. */
  INVALID_SOCIAL_FEED_DRAWING: 6302,
  /** Original drawing JSON exceeds 256 KiB UTF-8. */
  SOCIAL_FEED_DRAWING_TOO_LARGE: 6303,
  /** Drawing parent is unavailable, or an update targets a missing drawing. */
  SOCIAL_FEED_DRAWING_UNAVAILABLE: 6304,
  /** A different drawing already exists when first attaching one. */
  SOCIAL_FEED_DRAWING_EXISTS: 6305,
  /** Drawing nonce is stale or reused for different content. Re-read before retrying. */
  STALE_SOCIAL_FEED_DRAWING_UPDATE: 6306,
  /** Invalid social feed parameters, selectors, or mutually exclusive anchors. */
  INVALID_SOCIAL_FEED_PARAMS: 6310,
  /** Session, credential, viewing account, cursor, source, Tips capability, or viewport mismatch; also a request sequence or viewport revision rollback. */
  SOCIAL_FEED_SESSION_MISMATCH: 6311,
  /** Reading session expired or was invalidated, or a viewer token expired or was lost. Open a fresh read and use its returned token. */
  SOCIAL_FEED_SESSION_EXPIRED: 6312,
  /** Content does not exist or is not currently accessible. */
  SOCIAL_FEED_CONTENT_UNAVAILABLE: 6313,
  /** Position no longer qualifies for publication or a new attachment. */
  SOCIAL_FEED_POSITION_CLOSED: 6314,
  /** Selected position does not belong to the signed author. */
  SOCIAL_FEED_POSITION_NOT_OWNED: 6315,
  /** Item or action does not support the requested operation. */
  INVALID_SOCIAL_FEED_OPERATION: 6316,
  /** Published body cannot be edited; existing drawings may still be updated. */
  SOCIAL_FEED_CONTENT_ALREADY_PUBLISHED: 6317,
  /** Invalid mention/reply relationship, or an unavailable/cross-thread anchor, including a payment UUID used as a public Tip Feed ID. */
  INVALID_SOCIAL_FEED_MENTION: 6318,
  /** Author-scoped request ID was already used with different content. */
  SOCIAL_FEED_REQUEST_CONFLICT: 6319,
  /** Required authoritative position, action, cohort, or market data is unavailable. */
  SOCIAL_FEED_DATA_UNAVAILABLE: 6320,
  /** Text or mention count exceeds the operation's limit. */
  SOCIAL_FEED_CONTENT_TOO_LARGE: 6321,
  /** Like nonce is stale or reused with a different state. */
  STALE_SOCIAL_FEED_LIKE_UPDATE: 6322,
  /** A post has neither nonblank text nor a drawing, or a comment is blank. */
  EMPTY_SOCIAL_FEED_CONTENT: 6323,
  /** Feed reads are only available through public_query. */
  SOCIAL_FEED_QUERY_REMOVED: 6325,
  /** Image format, dimensions, integrity, ownership, readiness, expiry, hash, or count is invalid. */
  INVALID_SOCIAL_FEED_IMAGE: 6326,
  /** Initial history/thoughts directory exceeds 4 MiB; do not automatically retry the same query. */
  SOCIAL_FEED_HISTORY_TOO_LARGE: 6328,
  /** Attribution digests are empty, over 50 or repeated, or the item ID is not a lowercase UUID. */
  INVALID_ORDER_ATTRIBUTION: 6500,
  /** Creator claim ID is not a lowercase UUID v4. */
  INVALID_CREATOR_REQUEST: 6501,
  /** Claimable creator earnings are below the summary's minimum claim amount. */
  CREATOR_CLAIM_BELOW_MINIMUM: 6502,
  /** Creator payouts are disabled on this deployment. Retry later. */
  CREATOR_PAYOUTS_UNAVAILABLE: 6503,
  /** Claim ID already belongs to another creator or chain. Retry with a new claim ID. */
  CREATOR_CLAIM_CONFLICT: 6504,
  /** An open claim is under operator review; no new claim is accepted until it resolves. */
  CREATOR_CLAIM_UNDER_REVIEW: 6505,
  /** Invalid Tip fields, withdrawal values, configured background, recipient DDA, or confirmed fee cap. */
  INVALID_TIP_REQUEST: 6700,
  /** Tip replay changes business fields or its fee cap without a matching reconfirmed version. */
  TIP_SUBMISSION_CONFLICT: 6701,
  /** Available non-borrowed cash cannot cover the net Tip amount and the confirmed fee cap. */
  INSUFFICIENT_TIP_BALANCE: 6702,
  /** Tip missing, inaccessible, or not yet verified as credited for recipient access. */
  TIP_NOT_FOUND: 6703,
  /** No tracked Hyperliquid profile exists for the wallet, or it was removed. */
  TRACKED_PROFILE_NOT_FOUND: 6800,
  /** The tracked Hyperliquid profile is already linked to another account of the wallet. */
  TRACKED_PROFILE_LINKED_TO_OTHER_ACCOUNT: 6801,
  /** No stored Hyperliquid data exists for the request and Hyperliquid could not be read in time. */
  HYPERLIQUID_UNAVAILABLE: 6802,
  /** Malformed auth body, non-canonical SIWE, isolated subaccount, missing `sender`, or Bearer mixed with `signature`/`nonce`. */
  AUTH_INVALID_REQUEST: 6900,
  /** SIWE domain/URI is not allowlisted, or the HTTP `Origin` does not match the URI. */
  AUTH_DOMAIN_NOT_ALLOWED: 6901,
  /** SIWE verification failed, a Bearer header is missing on an auth route, or the operation needs a Login Session. */
  AUTH_UNAUTHORIZED: 6902,
  /** Access token expired. Refresh the Login Session and retry. */
  AUTH_ACCESS_TOKEN_EXPIRED: 6903,
  /** Malformed `Authorization` header, invalid access token, or unknown refresh token. Sign in again. */
  AUTH_INVALID_TOKEN: 6904,
  /** Login Session was logged out, evicted, revoked with its linked signer, or revoked after refresh token reuse. Sign in again. */
  AUTH_SESSION_REVOKED: 6905,
  /** Login Session passed its 90-day sliding refresh window. Sign in again. */
  AUTH_SESSION_EXPIRED: 6906,
  /** Login Session is not authorized for the requested subaccount. */
  AUTH_SUBACCOUNT_FORBIDDEN: 6907,
} as const;

/**
 * Codes that mean the Login Session is gone and only a new SIWE sign-in helps. When a refresh fails with one,
 * the app drops its stored session.
 */
export const MOBILE_DEAD_LOGIN_SESSION_ERROR_CODES: readonly number[] = [
  MOBILE_ERROR_CODES.AUTH_INVALID_TOKEN,
  MOBILE_ERROR_CODES.AUTH_SESSION_REVOKED,
  MOBILE_ERROR_CODES.AUTH_SESSION_EXPIRED,
];

/**
 * Union of all known mobile service API error codes.
 */
export type MobileErrorCode =
  (typeof MOBILE_ERROR_CODES)[keyof typeof MOBILE_ERROR_CODES];
