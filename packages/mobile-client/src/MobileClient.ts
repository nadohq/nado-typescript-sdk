import type { EngineClient } from '@nadohq/engine-client';
import { IndexerClient, mapIndexerPortfolio } from '@nadohq/indexer-client';
import {
  getNadoClientTypeHeaders,
  QUOTE_PRODUCT_ID,
  Subaccount,
  subaccountToHex,
  WalletClientWithAccount,
  WalletNotProvidedError,
} from '@nadohq/shared';
import axios, { AxiosError, AxiosInstance, AxiosResponse } from 'axios';
import { bytesToString, keccak256, zeroAddress, zeroHash } from 'viem';
import {
  mapMobileAttributeOrdersResult,
  mapMobileAuthNonce,
  mapMobileAvatarPreset,
  mapMobileAvatarSelectionToServer,
  mapMobileAvatarUpload,
  mapMobileClaimHyperliquidProfileResult,
  mapMobileCreatorClaim,
  mapMobileCreatorEarningsSummary,
  mapMobileFeedPage,
  mapMobileFollowBatchResult,
  mapMobileFollowListPage,
  mapMobileFollowListParamsToServer,
  mapMobileFollowMutationResult,
  mapMobileLoginSession,
  mapMobileNotificationCapabilitiesToServer,
  mapMobileNotificationInboxV2,
  mapMobileNotificationInboxV2ParamsToServer,
  mapMobileNotificationPreferences,
  mapMobileNotificationPreferencesToServer,
  mapMobileNotificationRegistrationV2,
  mapMobileNotificationSettingsToServer,
  mapMobileNotificationSettingsV2,
  mapMobileNotificationSubscriptions,
  mapMobileNotificationSubscriptionsUpdateToServer,
  mapMobilePositionLookup,
  mapMobilePositionLookupBatch,
  mapMobileProductEventToServer,
  mapMobileProfileSearchPage,
  mapMobileProfileSearchParamsToServer,
  mapMobileProfilesIncludeToServer,
  mapMobilePublicProfile,
  mapMobileReceivedTipsPage,
  mapMobileRegisteredWallet,
  mapMobileSocialFeedActionResolutionResult,
  mapMobileSocialFeedCommentResult,
  mapMobileSocialFeedCommentsPage,
  mapMobileSocialFeedDrawingMutationResult,
  mapMobileSocialFeedDrawingResult,
  mapMobileSocialFeedItem,
  mapMobileSocialFeedItemResponse,
  mapMobileSocialFeedLikeResult,
  mapMobileSocialFeedListParamsToServer,
  mapMobileSocialFeedMentionToServer,
  mapMobileSocialFeedPage,
  mapMobileSocialFeedPositionChart,
  mapMobileSocialFeedPositionHistory,
  mapMobileSocialFeedPositionResolutionResult,
  mapMobileSocialFeedPositionsPage,
  mapMobileSocialFeedPositionThoughts,
  mapMobileSocialFeedPresence,
  mapMobileSocialFeedRankedPage,
  mapMobileSocialFeedReadParamsToServer,
  mapMobileSocialFeedTopTradersPage,
  mapMobileSocialFeedUpdates,
  mapMobileSocialFeedUploadedImage,
  mapMobileSocialFeedWatchers,
  mapMobileSubmitTipParamsToServer,
  mapMobileSubmitTipResult,
  mapMobileTipCollateralMappings,
  mapMobileTipCollateralMappingsParamsToServer,
  mapMobileTipDetail,
  mapMobileTipsHistoryPage,
  mapMobileTipsHistoryParamsToServer,
  mapMobileTrackedTraderPositionsPage,
  mapMobileTrackedTraderProfile,
} from './dataMappers';
import {
  buildMobileSiweMessage,
  buildSignedMobileRequest,
  canonicalizeMobileInner,
  getMobileNonce,
  MOBILE_NONCE_DEFAULT_WINDOW_MS,
  MobileAuthenticatedRequest,
  MobileSignedInner,
  MobileSignedInnerByType,
  MobileSignedInnerParams,
} from './signing';
import {
  GetMobileAuthNonceParams,
  GetMobileCreatorEarningsSummaryParams,
  GetMobileFeedChartDrawingParams,
  GetMobileFeedCommentsParams,
  GetMobileFeedImageBytesParams,
  GetMobileFeedImageRequestParams,
  GetMobileFeedItemParams,
  GetMobileFeedParams,
  GetMobileFeedUpdatesParams,
  GetMobileFollowersParams,
  GetMobileFollowingParams,
  GetMobileForYouFeedParams,
  GetMobileFriendsFeedParams,
  GetMobileMarketFeedParams,
  GetMobileNotificationInboxV2Params,
  GetMobileNotificationPreferencesParams,
  GetMobileNotificationRegistrationV2Params,
  GetMobileNotificationSettingsV2Params,
  GetMobileNotificationSubscriptionsParams,
  GetMobilePositionChartParams,
  GetMobilePositionFeedParams,
  GetMobilePositionHistoryAllParams,
  GetMobilePositionHistoryParams,
  GetMobilePositionLookupBatchParams,
  GetMobilePositionLookupParams,
  GetMobilePositionThoughtsParams,
  GetMobilePositionWatchersParams,
  GetMobileProfileFeedParams,
  GetMobileProfilesParams,
  GetMobileReceivedTipsParams,
  GetMobileRegisteredWalletParams,
  GetMobileSelfFeedPositionsParams,
  GetMobileTipCollateralMappingsParams,
  GetMobileTipDetailParams,
  GetMobileTipsHistoryParams,
  GetMobileTopTradersFeedParams,
  GetMobileTrackedTraderParams,
  GetMobileTrackedTraderPositionsParams,
  GetMobileUsernameAvailabilityParams,
  MobileAttributeOrdersParams,
  MobileAttributeOrdersResult,
  MobileAuthNonce,
  MobileAvatarPreset,
  MobileAvatarUpload,
  MobileClaimCreatorEarningsParams,
  MobileClaimHyperliquidProfileParams,
  MobileClaimHyperliquidProfileResult,
  MobileCreateAvatarUploadParams,
  MobileCreateFeedCommentParams,
  MobileCreateFeedImageUploadParams,
  MobileCreateFeedPostParams,
  MobileCreatorClaim,
  MobileCreatorEarningsSummary,
  MobileFeedChartDrawingParams,
  MobileFeedImageRequest,
  MobileFeedPage,
  MobileFollowBatchResultItem,
  MobileFollowListPage,
  MobileFollowMutationResult,
  MobileLoginParams,
  MobileLoginSession,
  MobileLoginSessionOpts,
  MobileLoginSessionTarget,
  MobileMarkNotificationsSeenParams,
  MobileMarkTipsSeenParams,
  MobileNotificationInboxV2,
  MobileNotificationPreferences,
  MobileNotificationRegistrationV2,
  MobileNotificationSettingsV2,
  MobileNotificationSubscriptions,
  MobilePositionLookup,
  MobilePositionLookupBatch,
  MobilePositionPresenceParams,
  MobileProfileSearchPage,
  MobilePublicProfile,
  MobileReceivedTipsPage,
  MobileRecordFeedViewsParams,
  MobileRecordProductEventsParams,
  MobileRegisteredWallet,
  MobileRegisterExpoTokenParams,
  MobileRegisterExpoTokenV2Params,
  MobileSendTipParams,
  MobileSetAvatarParams,
  MobileSetBioParams,
  MobileSetFeedLikeParams,
  MobileSetFollowBatchParams,
  MobileSetFollowParams,
  MobileSetPrivateModeParams,
  MobileSetUsernameParams,
  MobileSignedRequestParams,
  MobileSocialFeedActionResolutionResult,
  MobileSocialFeedCommentResult,
  MobileSocialFeedCommentsPage,
  MobileSocialFeedDrawingMutationResult,
  MobileSocialFeedDrawingResult,
  MobileSocialFeedItem,
  MobileSocialFeedItemResponse,
  MobileSocialFeedLikeResult,
  MobileSocialFeedPage,
  MobileSocialFeedPositionChart,
  MobileSocialFeedPositionHistory,
  MobileSocialFeedPositionResolutionResult,
  MobileSocialFeedPositionsPage,
  MobileSocialFeedPositionThoughtsPage,
  MobileSocialFeedPresence,
  MobileSocialFeedRankedPage,
  MobileSocialFeedTopTradersPage,
  MobileSocialFeedUpdates,
  MobileSocialFeedUploadedImage,
  MobileSocialFeedWatchers,
  MobileSubmitTipParams,
  MobileSubmitTipResult,
  MobileTipCollateralMappings,
  MobileTipDetail,
  MobileTipsHistoryPage,
  MobileTrackedTraderBalanceChart,
  MobileTrackedTraderPositionsPage,
  MobileTrackedTraderProfile,
  MobileUnregisterExpoTokenParams,
  MobileUpdateNotificationPreferencesParams,
  MobileUpdateNotificationSettingsV2Params,
  MobileUpdateNotificationSubscriptionsParams,
  MobileUsernameAvailability,
  MobileVerifyAuthParams,
  ResolveMobileFeedActionParams,
  ResolveMobileFeedPositionParams,
  SearchMobileProfilesParams,
} from './types/clientTypes';
import {
  MOBILE_DEAD_LOGIN_SESSION_ERROR_CODES,
  MOBILE_ERROR_CODES,
} from './types/mobileErrorCodes';
import { MobileServerFailureError } from './types/MobileServerFailureError';
import {
  MobileServerAuthNonceRequest,
  MobileServerAuthNonceResponse,
  MobileServerAuthTokenPairResponse,
} from './types/serverAuthTypes';
import { MobileServerSuccessResponse } from './types/serverBaseTypes';
import {
  MobileServerExecuteResult,
  MobileServerExecuteSuccessResponse,
  MobileServerPublicExecuteRequest,
  MobileServerPublicExecuteSuccessResponse,
} from './types/serverExecuteTypes';
import {
  MobileServerPublicQueryRequest,
  MobileServerPublicQuerySuccessResponse,
  MobileServerSignedQuerySuccessResponse,
  MobileServerTipCollateralMappingsResponse,
  MobileServerTipsHistoryResponse,
} from './types/serverQueryTypes';
import {
  MobileServerExecuteRequestType,
  MobileServerPublicExecuteRequestByType,
  MobileServerPublicExecuteRequestType,
  MobileServerPublicQueryRequestByType,
  MobileServerPublicQueryRequestType,
  MobileServerSignedQueryRequestType,
} from './types/serverRequestTypes';
import { buildMobileFeedImageMultipart } from './utils/buildMobileFeedImageMultipart';
import { MOBILE_FEED_IMAGE_MAX_REQUEST_BYTES } from './utils/feed';
import { getMobileLoginSessionCoversSubaccount } from './utils/loginSession';
import {
  isMobileServerFailureResponse,
  isMobileServerSuccessResponse,
} from './utils/serverResponseGuards';

// The service can refuse an access token while the refresh token is still good, e.g. after its signing key
// rotates, so these codes on a request get one refresh as well. The refresh decides if the session is gone.
const REFRESHABLE_ACCESS_TOKEN_ERROR_CODES: readonly number[] = [
  MOBILE_ERROR_CODES.AUTH_ACCESS_TOKEN_EXPIRED,
  ...MOBILE_DEAD_LOGIN_SESSION_ERROR_CODES,
];

/**
 * Options for constructing a {@link MobileClient}.
 */
export interface MobileClientOpts {
  /**
   * Base URL of the mobile service API, e.g. {@link MOBILE_CLIENT_ENDPOINTS}.
   */
  url: string;
  /**
   * Wallet client used to sign Mobile requests.
   */
  walletClient?: WalletClientWithAccount;
  /**
   * If provided, this signer is used instead of `walletClient` for outer Mobile requests.
   */
  linkedSignerWalletClient?: WalletClientWithAccount;
  /** Engine client with the owner wallet used by {@link MobileClient.sendTip} to sign withdrawals. */
  engineClient?: Pick<EngineClient, 'payloadBuilder'>;
  /** Indexer client used by {@link MobileClient.sendTip} to resolve the recipient's DDA. */
  indexerClient?: Pick<IndexerClient, 'getSubaccountDDA'>;
  /**
   * If provided, identifies the calling client, sent as a header with every request.
   */
  clientType?: string;
  /**
   * If provided, reads the app's Login Session. While it returns one that covers the request's subaccount (see
   * {@link getMobileLoginSessionCoversSubaccount}), signed operations send `Authorization: Bearer` instead of
   * asking a wallet for an EIP-712 signature.
   */
  loginSession?: MobileLoginSessionOpts;
  /**
   * If provided, returns the current time in millis and replaces `Date.now()` when defaulting a request nonce.
   * Pass a server-synced time (e.g. from `EngineClient.getTime`) so signed requests survive device clock drift.
   */
  getNowTimeMillis?: () => number;
}

/**
 * Client for the Nado mobile service API: usernames, bios, avatars, public profile lookups, the global
 * trade feed, session-based social feeds, the follower/following graph, privacy settings, and push
 * notification device/preference management.
 */
export class MobileClient {
  readonly opts: MobileClientOpts;
  readonly axiosInstance: AxiosInstance;
  // The session a Bearer body was built for, so the send uses the session that was checked against its sender
  // instead of a second read that could return another subaccount's session.
  private readonly loginSessionByRequest = new WeakMap<
    object,
    MobileLoginSession
  >();

  constructor(opts: MobileClientOpts) {
    this.opts = opts;
    this.axiosInstance = axios.create({
      withCredentials: true,
      // We have custom logic to validate response status and create an appropriate error
      validateStatus: () => true,
      headers: getNadoClientTypeHeaders(opts.clientType),
    });
    // A transport error keeps the request it failed on: the Bearer header, and on `/auth/*` the refresh
    // token or SIWE signature in the body. Callers log what they catch, so only the message and code are kept.
    this.axiosInstance.interceptors.response.use(
      undefined,
      (error: unknown) => {
        throw axios.isAxiosError(error)
          ? new AxiosError(error.message, error.code)
          : error;
      },
    );
  }

  /**
   * Sets the linked signer for Mobile requests.
   *
   * @param linkedSignerWalletClient The signer for outer Mobile requests. Set to null to use the default wallet.
   */
  public setLinkedSigner(
    linkedSignerWalletClient: WalletClientWithAccount | null,
  ) {
    this.opts.linkedSignerWalletClient = linkedSignerWalletClient ?? undefined;
  }

  /*
  Login Sessions
   */

  /**
   * Signs in with one SIWE signature: fetches a nonce, builds the message, signs it and verifies it. A
   * `wallet` scope is signed by the owner wallet; a `subaccount` scope by the `signer` it names. Returns the
   * new session for the app to store.
   *
   * @throws {WalletNotProvidedError} If the required signer is not configured.
   * @throws {MobileServerFailureError} If the domain is not allowed (6901) or verification fails (6902).
   */
  async login(params: MobileLoginParams): Promise<MobileLoginSession> {
    const { walletClient, linkedSignerWalletClient } = this.opts;
    const signer = (() => {
      if (params.scope === 'subaccount' && params.signer === 'linkedSigner') {
        return linkedSignerWalletClient;
      }
      return walletClient;
    })();
    if (!signer) {
      throw new WalletNotProvidedError();
    }
    const target: MobileLoginSessionTarget =
      params.scope === 'wallet'
        ? { wallet: signer.account.address }
        : {
            sender: subaccountToHex({
              subaccountOwner: params.subaccountOwner,
              subaccountName: params.subaccountName,
            }),
          };
    const origin = { domain: params.domain, uri: params.uri };
    const nonce = await this.getAuthNonce({ ...origin, ...target });
    const message = buildMobileSiweMessage({
      ...origin,
      ...target,
      address: signer.account.address,
      chainId: nonce.chainId,
      nonce: nonce.nonce,
      issuedAt: nonce.issuedAt,
      expirationTime: nonce.expiresAt,
      statement: params.statement,
    });
    const signature = await signer.signMessage({ message });
    return this.verifyAuth({ message, signature });
  }

  /**
   * First step of {@link login}, for signing outside the client. Build the message with
   * {@link buildMobileSiweMessage} from the returned strings, sign it, and pass it to {@link verifyAuth}
   * within 90 seconds.
   *
   * @throws {MobileServerFailureError} If the request is invalid (6900) or the domain is not allowed (6901).
   */
  async getAuthNonce(
    params: GetMobileAuthNonceParams,
  ): Promise<MobileAuthNonce> {
    const { domain, uri } = params;
    const body: MobileServerAuthNonceRequest =
      params.wallet != null
        ? { domain, uri, wallet: params.wallet }
        : { domain, uri, sender: params.sender };
    return mapMobileAuthNonce(
      await this.postAuth<MobileServerAuthNonceResponse>('nonce', body),
    );
  }

  /**
   * Last step of {@link login}, for signing outside the client. Returns the new session for the app to store.
   *
   * @throws {MobileServerFailureError} If the message is not canonical (6900), the domain is not allowed
   * (6901), or verification fails (6902).
   */
  async verifyAuth(
    params: MobileVerifyAuthParams,
  ): Promise<MobileLoginSession> {
    return mapMobileLoginSession(
      await this.postAuth<MobileServerAuthTokenPairResponse>('verify', {
        message: params.message,
        signature: params.signature,
      }),
    );
  }

  /**
   * Rotates both tokens of a Login Session. Store the returned session: for 60 seconds the old refresh token
   * returns the same new refresh token, and after that presenting it again revokes the session.
   *
   * @throws {MobileServerFailureError} If the session is gone (6904, 6905, 6906; see
   * {@link isMobileDeadLoginSessionError}), or on a transient failure such as HTTP 503.
   */
  async refreshAuth(refreshToken: string): Promise<MobileLoginSession> {
    return mapMobileLoginSession(
      await this.postAuth<MobileServerAuthTokenPairResponse>('refresh', {
        refresh_token: refreshToken,
      }),
    );
  }

  /**
   * Revokes a Login Session on the service.
   *
   * @throws {MobileServerFailureError} If the service rejects the request.
   */
  async logout(refreshToken: string): Promise<void> {
    await this.postAuth('logout', { refresh_token: refreshToken });
  }

  /*
  Public queries
   */

  /**
   * Returns the current server-owned avatar catalogue in display order.
   *
   * @throws {MobileServerFailureError} With `SERVICE_UNAVAILABLE` when avatar storage is not configured.
   */
  async getAvatarPresets(): Promise<MobileAvatarPreset[]> {
    const body: MobileServerPublicQueryRequest<'avatar_presets'> = {
      type: 'avatar_presets',
    };
    const data = await this.publicQuery(body);
    return data.presets.map(mapMobileAvatarPreset);
  }

  /**
   * Checks whether a username derived from the given display name is available to claim.
   */
  async getUsernameAvailability(
    params: GetMobileUsernameAvailabilityParams,
  ): Promise<MobileUsernameAvailability> {
    const body: MobileServerPublicQueryRequest<'username_availability'> = {
      type: 'username_availability',
      display_name: params.displayName,
    };
    const data = await this.publicQuery(body);
    return { username: data.username, available: data.available };
  }

  /**
   * Looks up public profiles, optionally with follower totals and a follow summary. Returns one profile per
   * requested subaccount, in the requested order, so callers can correlate positionally. Every non-isolated
   * subaccount resolves, with `username` and `displayName` `null` until a username is claimed. Private Mode
   * does not hide the profile itself, only the account's activity.
   *
   * This is the only profile route, so use it for a single subaccount too. It is unsigned, which means
   * `include.followSummary.viewAs` is an unauthenticated claim.
   *
   * @throws {MobileServerFailureError} With error code `INVALID_PROFILES_REQUEST` if `subaccounts` is empty,
   * holds duplicates, or exceeds `MOBILE_PROFILES_MAX_BATCH_SIZE` (25), or `PROFILE_NOT_FOUND` if any
   * requested subaccount — or the follow summary's `viewAs` — is in the engine-created isolated namespace.
   * One isolated member fails the whole batch rather than being omitted.
   */
  async getProfiles(
    params: GetMobileProfilesParams,
  ): Promise<MobilePublicProfile[]> {
    const body: MobileServerPublicQueryRequest<'profiles'> = {
      type: 'profiles',
      subaccounts: params.subaccounts.map(subaccountToHex),
      include: params.include
        ? mapMobileProfilesIncludeToServer(params.include)
        : undefined,
    };
    const data = await this.publicQuery(body);
    return data.profiles.map(mapMobilePublicProfile);
  }

  /**
   * Searches claimed profiles by the start of their username, in ascending username order with an exact
   * match first. Only current claimed identities match: an unnamed profile never does, and Private Mode does
   * not hide one. Takes the same `include` as {@link MobileClient.getProfiles}, so a page can carry follower
   * totals and a follow summary without a second request; as there, `include.followSummary.viewAs` is an
   * unauthenticated claim on an unsigned route.
   *
   * Pagination is live rather than snapshot, so deduplicate matches by subaccount across pages. A cursor is
   * bound to the query alone, so `include` and `limit` may change between pages.
   *
   * @throws {MobileServerFailureError} With error code `INVALID_PROFILE_SEARCH_REQUEST` if `query` is outside
   * the username alphabet or length or `limit` is out of range (1-50, or 1-25 with an include),
   * `INVALID_PROFILE_SEARCH_CURSOR` if the cursor is malformed or was issued for a different query (discard
   * it and restart from the first page), or `PROFILE_NOT_FOUND` if `include.followSummary.viewAs` is in the
   * engine-created isolated namespace.
   */
  async searchProfiles(
    params: SearchMobileProfilesParams,
  ): Promise<MobileProfileSearchPage> {
    const body: MobileServerPublicQueryRequest<'search_profiles'> = {
      type: 'search_profiles',
      ...mapMobileProfileSearchParamsToServer(params),
    };
    const data = await this.publicQuery(body);
    return mapMobileProfileSearchPage(data);
  }

  /**
   * Fetches a page of the accounts that follow the given Profile.
   *
   * Ordering depends on `viewAs`. With it, accounts the Viewer already follows come first, unfamiliar
   * accounts second, and every row carries an `isFollowing`. Without it, the page is ordered by the listed
   * relationship alone and no row carries an `isFollowing`. In both cases the newest listed relationship
   * comes first within a group, with a bytes32 tie-break. The grouping is evaluated per request against the
   * live graph, so following an account from inside the list moves it between groups on the next page —
   * deduplicate by subaccount and do not re-sort locally.
   *
   * @throws {MobileServerFailureError} With error code `PROFILE_NOT_FOUND` if the viewed Profile or `viewAs`
   * is isolated, `INVALID_FOLLOW_CURSOR` if the cursor is malformed or was issued for a different `viewAs`,
   * Profile, or list direction (discard it and restart from the first page), or `INVALID_FOLLOW_LIMIT` if
   * `limit` is outside 1–50.
   */
  async getFollowers(
    params: GetMobileFollowersParams,
  ): Promise<MobileFollowListPage> {
    const body: MobileServerPublicQueryRequest<'followers'> = {
      type: 'followers',
      ...mapMobileFollowListParamsToServer(params),
    };
    const data = await this.publicQuery(body);
    return mapMobileFollowListPage(data);
  }

  /**
   * Fetches a page of the accounts the given Profile follows. Ordering, cursor rules, and errors match
   * {@link MobileClient.getFollowers}. When `viewAs` reads its own Following list every row is familiar, so
   * every `isFollowing` is `true`.
   */
  async getFollowing(
    params: GetMobileFollowingParams,
  ): Promise<MobileFollowListPage> {
    const body: MobileServerPublicQueryRequest<'following'> = {
      type: 'following',
      ...mapMobileFollowListParamsToServer(params),
    };
    const data = await this.publicQuery(body);
    return mapMobileFollowListPage(data);
  }

  /**
   * Fetches the stored profile and Hyperliquid account numbers of a tracked trader. A slow or down Hyperliquid
   * never fails it; its account numbers are then the last stored ones, or null.
   * @throws {MobileServerFailureError} With `TRACKED_PROFILE_NOT_FOUND` (6800) if the subaccount is not a tracked
   * trader or the trader asked to be removed.
   */
  async getTrackedTraderProfile(
    params: GetMobileTrackedTraderParams,
  ): Promise<MobileTrackedTraderProfile> {
    const body: MobileServerPublicQueryRequest<'tracked_trader_profile'> = {
      type: 'tracked_trader_profile',
      subaccount: subaccountToHex(params.subaccount),
    };
    const data = await this.publicQuery(body);
    return mapMobileTrackedTraderProfile(data.profile);
  }

  /**
   * Fetches a tracked trader's account value and profit over `day`, `week` and `month`, in the same shape as the
   * indexer client's `getPortfolio`. Values are plain USD decimals as Hyperliquid states them, and times are Unix
   * seconds; the volume, trade size and market count series are always empty. The weight is high, so request it
   * only where the chart is shown.
   * @throws {MobileServerFailureError} With `TRACKED_PROFILE_NOT_FOUND` (6800) if the subaccount is not a tracked
   * trader, the trader asked to be removed or the profile's `privateMode` is true, or `HYPERLIQUID_UNAVAILABLE`
   * (6802) if no chart is stored and Hyperliquid could not be read in time.
   */
  async getTrackedTraderBalanceChart(
    params: GetMobileTrackedTraderParams,
  ): Promise<MobileTrackedTraderBalanceChart> {
    const body: MobileServerPublicQueryRequest<'tracked_trader_balance_chart'> =
      {
        type: 'tracked_trader_balance_chart',
        subaccount: subaccountToHex(params.subaccount),
      };
    const data = await this.publicQuery(body);
    return mapIndexerPortfolio(data.portfolio);
  }

  /**
   * Fetches a page of a tracked trader's Hyperliquid positions, open and closed. Pass `nextCursor` unchanged with
   * the same `open` and `orderByCloseId` to read on.
   * @throws {MobileServerFailureError} With `TRACKED_PROFILE_NOT_FOUND` (6800) if the subaccount is not a tracked
   * trader, the trader asked to be removed or the profile's `privateMode` is true, `INVALID_SOCIAL_FEED_PARAMS`
   * (6310) if `limit` is outside 1-500 or `orderByCloseId` is set without `open: false`, or `INVALID_FEED_CURSOR`
   * (6301) if the cursor is malformed or was made for the other order.
   */
  async getTrackedTraderPositions(
    params: GetMobileTrackedTraderPositionsParams,
  ): Promise<MobileTrackedTraderPositionsPage> {
    const body: MobileServerPublicQueryRequest<'tracked_trader_positions'> = {
      type: 'tracked_trader_positions',
      subaccount: subaccountToHex(params.subaccount),
      open: params.open,
      order_by_close_id: params.orderByCloseId,
      cursor: params.cursor,
      limit: params.limit,
    };
    return mapMobileTrackedTraderPositionsPage(await this.publicQuery(body));
  }

  /**
   * Fetches a page of the global trade feed: public perpetual trades, newest first, optionally filtered by a
   * whole-dollar minimum notional (omitted means unfiltered). Trades by subaccounts that have not claimed a
   * username are included with `null` name fields; only private accounts are filtered out. The feed is
   * best-effort rather than authoritative history, and pagination is live (not snapshot), so deduplicate pages
   * by {@link MobileFeedTrade.orderDigest}.
   *
   * @throws {MobileServerFailureError} With error code `INVALID_FEED_FILTER` if `minimumNotional` or
   * `limit` is outside its allowed domain (fix the request; do not retry unchanged), or
   * `INVALID_FEED_CURSOR` if the cursor is malformed or was issued for a different `minimumNotional`
   * (discard the cursor and restart from the first page).
   */
  async getFeed(params: GetMobileFeedParams = {}): Promise<MobileFeedPage> {
    const body: MobileServerPublicQueryRequest<'feed'> = {
      type: 'feed',
      minimum_notional: params.minimumNotional,
      limit: params.limit,
      cursor: params.cursor,
    };
    const data = await this.publicQuery(body);
    return mapMobileFeedPage(data);
  }

  /**
   * Fetches chronological For You recommendations with server-side author/thread constraints.
   * Includes public Tips by default. Market, minimum-notional or source filters exclude Tips.
   * Always public, with optional viewAs for relationship state. Preserve the session, viewAs, filters, and limit
   * when paging, including through empty pages with a nextCursor. On 6312, reopen the session with the
   * current viewer token and use the token returned by the fresh read.
   * @param params - Filters, pagination, optional viewing account, and browser credential; no signing identity.
   * @returns A fixed-session page with its ranking version and new-content watermark.
   * @throws {MobileServerFailureError} On invalid parameters, session mismatch/expiry, or unavailable data.
   * @throws {MobileUnsupportedFeedItemError} If the service returns an unsupported item kind.
   */
  async getForYouFeed(
    params: GetMobileForYouFeedParams = {},
  ): Promise<MobileSocialFeedRankedPage> {
    const body: MobileServerPublicQueryRequest<'for_you_feed'> = {
      type: 'for_you_feed',
      include_tips: true,
      market_category: params.marketCategory,
      ...mapMobileSocialFeedListParamsToServer(params),
      ...mapMobileSocialFeedReadParamsToServer(params),
    };
    const data = await this.publicQuery(body);
    return mapMobileSocialFeedRankedPage(data);
  }

  /**
   * Fetches chronological content by qualified Top Traders, with official account PnL badges.
   * Always public; neither a wallet nor one-click trading setup is required.
   * @param params - Filters, pagination, optional viewing account, and browser credential.
   * @returns A page with its qualification cohort; an unavailable cohort fails instead of returning an empty ranking.
   * @throws {MobileServerFailureError} On request/session errors or unavailable cohort data.
   * @throws {MobileUnsupportedFeedItemError} If the service returns an unsupported item kind.
   */
  async getTopTradersFeed(
    params: GetMobileTopTradersFeedParams = {},
  ): Promise<MobileSocialFeedTopTradersPage> {
    const body: MobileServerPublicQueryRequest<'top_traders_feed'> = {
      type: 'top_traders_feed',
      market_category: params.marketCategory,
      ...mapMobileSocialFeedListParamsToServer(params),
      ...mapMobileSocialFeedReadParamsToServer(params),
    };
    const data = await this.publicQuery(body);
    return mapMobileSocialFeedTopTradersPage(data);
  }

  /**
   * Fetches public content by authors followed by viewAs, without a signature. One-way following is sufficient.
   * @param params - Required viewing account on every request, filters, pagination, and browser credential.
   * @returns A chronological Friends page and reading session.
   * @throws {MobileServerFailureError} On invalid viewing account, session errors, or feed query failure.
   * @throws {MobileUnsupportedFeedItemError} If the service returns an unsupported item kind.
   */
  async getFriendsFeed(
    params: GetMobileFriendsFeedParams,
  ): Promise<MobileSocialFeedRankedPage> {
    const body: MobileServerPublicQueryRequest<'friends_feed'> = {
      type: 'friends_feed',
      include_tips: true,
      market_category: params.marketCategory,
      ...mapMobileSocialFeedListParamsToServer(params),
      view_as: subaccountToHex(params.viewAs),
      viewer_token: params.viewerToken,
    };
    const data = await this.publicQuery(body);
    return mapMobileSocialFeedRankedPage(data);
  }

  /**
   * Fetches visible content authored by the requested subaccount and public Tips it sent or received.
   * A received Tip's author is its sender. Authors can also read their own hidden content.
   * Setting `marketCategory`, `minimumNotional` or `source` excludes Tips, as does a nonempty `feedTypes`
   * filter that omits `tips`.
   * Providing a `sessionId` reuses that session even when `cursor` is omitted.
   * When an older Profile Feed session returns `SOCIAL_FEED_SESSION_MISMATCH` (6311) after an upgrade,
   * discard the session, page cursors, and update cursor, then read the first page again.
   * A valid viewer token may be reused.
   * @param params - Target identity, filters, pagination, and optional public viewing account.
   * @returns A profile feed page and its read session.
   * @throws {MobileServerFailureError} On invalid parameters, session errors, or inaccessible content.
   * @throws {MobileUnsupportedFeedItemError} If the service returns an unsupported item kind.
   */
  async getProfileFeed(
    params: GetMobileProfileFeedParams,
  ): Promise<MobileSocialFeedPage> {
    const body: MobileServerPublicQueryRequest<'profile_feed'> = {
      type: 'profile_feed',
      // TODO: Remove this compatibility flag once the service includes public Tips by default.
      include_tips: true,
      subaccount: subaccountToHex(params.subaccount),
      market_category: params.marketCategory,
      ...mapMobileSocialFeedListParamsToServer(params),
      ...mapMobileSocialFeedReadParamsToServer(params),
    };
    const data = await this.publicQuery(body);
    return mapMobileSocialFeedPage(data);
  }

  /**
   * Fetches published content for one market.
   * @param params - Product ID, content/size filters, pagination, and public viewing account.
   * @returns A market page without main-feed ranking fields.
   * @throws {MobileServerFailureError} On an unknown market, session errors, or unavailable data.
   * @throws {MobileUnsupportedFeedItemError} If the service returns an unsupported item kind.
   */
  async getMarketFeed(
    params: GetMobileMarketFeedParams,
  ): Promise<MobileSocialFeedPage> {
    const body: MobileServerPublicQueryRequest<'market_feed'> = {
      type: 'market_feed',
      product_id: params.productId,
      ...mapMobileSocialFeedListParamsToServer(params),
      ...mapMobileSocialFeedReadParamsToServer(params),
    };
    const data = await this.publicQuery(body);
    return mapMobileSocialFeedPage(data);
  }

  /**
   * Fetches already published content for a position lifecycle. This is not full position history
   * and includes hidden content owned by viewAs under account_view. It does not recreate suppressed activity.
   * @param params - Position UUID, filters, pagination, and public viewing account.
   * @returns A fixed-session position feed page.
   * @throws {MobileServerFailureError} On inaccessible content, session errors, or unavailable data.
   * @throws {MobileUnsupportedFeedItemError} If the service returns an unsupported item kind.
   */
  async getPositionFeed(
    params: GetMobilePositionFeedParams,
  ): Promise<MobileSocialFeedPage> {
    const body: MobileServerPublicQueryRequest<'position_feed'> = {
      type: 'position_feed',
      position_id: params.positionId,
      ...mapMobileSocialFeedListParamsToServer(params),
      ...mapMobileSocialFeedReadParamsToServer(params),
    };
    const data = await this.publicQuery(body);
    return mapMobileSocialFeedPage(data);
  }

  /**
   * Reads one item visible to viewAs, including that account's own hidden content.
   * Creates an item session directly when sessionId is omitted.
   * Select exactly one public itemId or payment tipId. Public Tips are supported by default.
   * Reading does not increment views; use {@link recordFeedViews} independently when reporting views.
   * @param params - Public item or payment UUID, preview limit, and optional existing session/read identity.
   * @returns The complete item and authorized reading session.
   * @throws {MobileServerFailureError} On invalid selectors, inaccessible content, or session mismatch/expiry.
   * @throws {MobileUnsupportedFeedItemError} If the service returns an unsupported item kind.
   */
  async getFeedItem(
    params: GetMobileFeedItemParams,
  ): Promise<MobileSocialFeedItemResponse> {
    const body: MobileServerPublicQueryRequest<'feed_item'> = {
      type: 'feed_item',
      item_id: params.itemId,
      tip_id: params.tipId,
      include_tips: true,
      comment_preview_limit: params.commentPreviewLimit,
      session_id: params.sessionId,
      ...mapMobileSocialFeedReadParamsToServer(params),
    };
    const data = await this.publicQuery(body);
    return mapMobileSocialFeedItemResponse(data);
  }

  /**
   * Polls authorized visible items and positions without inserting or reordering list members.
   * Includes ROI bases even for sessions whose initial response omitted them.
   * Increment requestSeq across the entire session, including viewport changes; never reset it for a new viewport.
   * Accept only the current session and viewportRevision's latest requestSeq; discard stale patches and cursors together.
   * Updates currently always return reset=true. Apply author details, capabilities, and Tip totals even
   * if the item version is unchanged.
   * Null clears only nullable fields. On reset, an omitted publicTipTotal clears its prior display value;
   * other omitted fields remain unchanged. Retain a Tip's immutable payment identifiers and amount.
   * Stop polling off-screen. On 6312, reopen the read session with the current viewer token and use the
   * returned token for subsequent polls.
   * @param params - Session, visible IDs, update baseline, sequence, and matching read identity.
   * @returns Item/position patches, revoked targets, and a new-content hint.
   * @throws {MobileServerFailureError} On invalid or unauthorized targets, session expiry, or unavailable data.
   */
  async getFeedUpdates(
    params: GetMobileFeedUpdatesParams,
  ): Promise<MobileSocialFeedUpdates> {
    const body: MobileServerPublicQueryRequest<'feed_updates'> = {
      type: 'feed_updates',
      session_id: params.sessionId,
      visible_item_ids: params.visibleItemIds,
      visible_position_ids: params.visiblePositionIds,
      update_cursor: params.updateCursor,
      viewport_revision: params.viewportRevision,
      request_seq: params.requestSeq,
      viewer_token: params.viewerToken,
    };
    const data = await this.publicQuery(body);
    return mapMobileSocialFeedUpdates(data);
  }

  /**
   * Fetches the push notification preferences of the wallet that owns the given Expo push token. Unsigned —
   * the token identifies the wallet on its own. Falls back to the backend's defaults if the wallet has never
   * updated its preferences.
   *
   * @throws {MobileServerFailureError} With error code `INVALID_EXPO_TOKEN` if the token is malformed, or is
   * not currently registered to a wallet.
   * @deprecated Use {@link getNotificationSettingsV2} instead.
   */
  async getNotificationPreferences(
    params: GetMobileNotificationPreferencesParams,
  ): Promise<MobileNotificationPreferences> {
    const body: MobileServerPublicQueryRequest<'notification_preferences'> = {
      type: 'notification_preferences',
      expo_token: params.expoToken,
    };
    const data = await this.publicQuery(body);
    return mapMobileNotificationPreferences(data.preferences);
  }

  /**
   * Resolves the wallet that an Expo push token is currently registered to, along with the redacted metadata
   * of the device that registered it. Unsigned — the token identifies the wallet on its own. Use it to check
   * whether a locally held token is still active and which wallet currently owns it, since registering the
   * same token under another wallet transfers ownership.
   *
   * @throws {MobileServerFailureError} With error code `INVALID_EXPO_TOKEN` if the token is malformed, or is
   * not currently registered to a wallet — including a token that was unregistered. The backend does not
   * distinguish those cases.
   */
  async getRegisteredWallet(
    params: GetMobileRegisteredWalletParams,
  ): Promise<MobileRegisteredWallet> {
    const body: MobileServerPublicQueryRequest<'registered_wallet'> = {
      type: 'registered_wallet',
      expo_token: params.expoToken,
    };
    const data = await this.publicQuery(body);
    return mapMobileRegisteredWallet(data);
  }

  /**
   * Looks up a position lifecycle UUID from its indexer identity without requiring a signature.
   * @param params - Owning subaccount, market, margin mode, direction, and opening submission index.
   * @returns The lifecycle UUID for use with position history and other position queries.
   * @throws {MobileServerFailureError} If the service rejects the lookup.
   */
  async getPositionLookup(
    params: GetMobilePositionLookupParams,
  ): Promise<MobilePositionLookup> {
    const body: MobileServerPublicQueryRequest<'position_lookup'> = {
      type: 'position_lookup',
      subaccount: subaccountToHex(params.subaccount),
      product_id: params.productId,
      margin_mode: params.marginMode,
      direction: params.direction,
      open_id: params.openId,
    };
    return mapMobilePositionLookup(await this.publicQuery(body));
  }

  /**
   * Looks up position UUIDs for 1–20 keys without a wallet signature.
   * Results preserve input order and duplicates.
   * Omitting a key's openId looks up the currently open position matching its other fields.
   * @param params - Lookup keys and an optional viewing subaccount applied to every key.
   * @returns One success or failure per key. Individual failures do not reject the promise.
   * @throws {MobileServerFailureError} On batch-level validation, rate-limit or service failures.
   * @throws {Error} On transport failures or unsupported service responses.
   */
  async getPositionLookupBatch(
    params: GetMobilePositionLookupBatchParams,
  ): Promise<MobilePositionLookupBatch> {
    const body: MobileServerPublicQueryRequest<'position_lookup_batch'> = {
      type: 'position_lookup_batch',
      keys: params.keys.map((key) => ({
        subaccount: subaccountToHex(key.subaccount),
        product_id: key.productId,
        margin_mode: key.marginMode,
        direction: key.direction,
        open_id: key.openId,
      })),
      view_as: params.viewAs ? subaccountToHex(params.viewAs) : undefined,
    };
    return mapMobilePositionLookupBatch(await this.publicQuery(body));
  }

  /**
   * Lists a selected account's current positions without signing or authenticating ownership.
   * Publication and attachment eligibility are hints that the service rechecks on writes.
   * @param params - Viewing subaccount, optional market filter, page size, and opaque cursor.
   * @returns Current position candidates, their eligibility hints, the next cursor, and observation time.
   * @throws {MobileServerFailureError} On invalid parameters, an unsupported viewing account, or unavailable
   * position data. An account with no open positions returns an empty page instead of an error.
   */
  async getSelfFeedPositions(
    params: GetMobileSelfFeedPositionsParams,
  ): Promise<MobileSocialFeedPositionsPage> {
    const body: MobileServerPublicQueryRequest<'self_feed_positions'> = {
      type: 'self_feed_positions',
      view_as: subaccountToHex(params.viewAs),
      product_id: params.productId,
      cursor: params.cursor,
      limit: params.limit,
    };
    return mapMobileSocialFeedPositionsPage(await this.publicQuery(body));
  }

  /**
   * Resolves a slash command against a selected account without changing the caller's input.
   * @param params - Viewing subaccount, original command text, and optional market disambiguation.
   * @returns The resolution, nullable market, candidate positions, and reason for an empty result.
   * @throws {MobileServerFailureError} On invalid parameters, an unsupported viewing account, or unavailable
   * source data. Unknown markets and accounts without open positions are normal resolution results.
   */
  async resolveFeedPosition(
    params: ResolveMobileFeedPositionParams,
  ): Promise<MobileSocialFeedPositionResolutionResult> {
    const body: MobileServerPublicQueryRequest<'resolve_feed_position'> = {
      type: 'resolve_feed_position',
      view_as: subaccountToHex(params.viewAs),
      input: params.input,
      product_id: params.productId,
    };
    return mapMobileSocialFeedPositionResolutionResult(
      await this.publicQuery(body),
    );
  }

  /**
   * Resolves every trusted lifecycle segment of an order without requiring a signature.
   * @param params - Order-owning subaccount and order digest; selecting the account is not authentication.
   * @returns Trusted action candidates and their observation time, or a pending result with no actions.
   * @throws {MobileServerFailureError} On invalid parameters, an inaccessible order, or unavailable source
   * data. Pending projection is a successful result, not a source failure.
   */
  async resolveFeedAction(
    params: ResolveMobileFeedActionParams,
  ): Promise<MobileSocialFeedActionResolutionResult> {
    const body: MobileServerPublicQueryRequest<'resolve_feed_action'> = {
      type: 'resolve_feed_action',
      view_as: subaccountToHex(params.viewAs),
      order_digest: params.orderDigest,
    };
    return mapMobileSocialFeedActionResolutionResult(
      await this.publicQuery(body),
    );
  }

  /**
   * Reads a drawing publicly without issuing a reading session. Supplied sessions retain their scope.
   * @param params - Parent item, optional viewing account, and optional original session and viewer token.
   * @returns The parent ID and version, with a nullable drawing whose data may legitimately be false or zero.
   * @throws {MobileServerFailureError} On invalid parameters, session mismatch or expiry, unavailable data,
   * or `SOCIAL_FEED_DRAWING_UNAVAILABLE` when the parent is inaccessible. A readable parent without a drawing
   * returns null. Acquire a new reading session when the original has expired.
   */
  async getFeedChartDrawing(
    params: GetMobileFeedChartDrawingParams,
  ): Promise<MobileSocialFeedDrawingResult> {
    const body: MobileServerPublicQueryRequest<'feed_chart_drawing'> = {
      type: 'feed_chart_drawing',
      item_id: params.itemId,
      session_id: params.sessionId,
      ...mapMobileSocialFeedReadParamsToServer(params),
    };
    return mapMobileSocialFeedDrawingResult(await this.publicQuery(body));
  }

  /**
   * Resolves a backend feed image path against this client's mobile gateway URL.
   * @param path - Backend path from image metadata, rooted at /v1/mobile or the mobile service root.
   * @returns An absolute URL suitable for authenticated fetches.
   */
  resolveFeedImageUrl(path: string): string {
    return `${this.opts.url}${path.replace(/^\/v1\/mobile(?=\/)/, '')}`;
  }

  /**
   * Prepares a protected image request for native image components without downloading or encoding bytes.
   * Does not increment view counts.
   * @param params - Image path from metadata plus the original session credentials.
   * @returns Absolute URL and headers; pass them as the image source's URI and headers.
   */
  getFeedImageRequest(
    params: GetMobileFeedImageRequestParams,
  ): MobileFeedImageRequest {
    return {
      url: this.resolveFeedImageUrl(params.path),
      headers: {
        'x-feed-session-id': params.sessionId,
        'x-feed-viewer-token': params.viewerToken,
      },
    };
  }

  /**
   * Fetches protected feed image bytes using the reading session that fully delivered the parent item.
   * Does not increment view counts.
   * @param params - Image path from metadata plus the original session credentials.
   * @returns Raw image bytes.
   * @throws {MobileServerFailureError} On session, permission, or availability errors.
   */
  async getFeedImageBytes(
    params: GetMobileFeedImageBytesParams,
  ): Promise<Uint8Array> {
    const { url, headers } = this.getFeedImageRequest(params);
    return this.publicGetBytes(url, headers);
  }

  /**
   * Reads complete Reply or Tip groups in server order with bidirectional pagination; the limit counts groups.
   * Ordinary hot replies may lead the thread; Tips rank by amount and occupy positions 2, 5, 8, and so on.
   * Descendants and standalone-Tip replies remain oldest first. Never re-sort or split a returned group.
   * Mixed threads include Tips by default. A Tip anchor is its public Feed UUID;
   * to find a Tip descendant in an original-post thread, anchor the Tip group then inspect its replies.
   * Preview cursors open the first complete group page in the same snapshot; do not prepend preview items.
   * Independent reads create a public-only session; reused sessions retain their original scope.
   * @param params - Public root item, at most one reply anchor, Tip anchor, or cursor, and read perspective.
   * Paging requires the original session and viewer token.
   * @returns Complete groups, whole-thread counts including Tips, cursors, anchors, and session.
   * @throws {MobileServerFailureError} On invalid parameters, session mismatch or expiry, inaccessible content,
   * or unavailable data. Restart pagination with a new session after expiry; do not reuse the old cursor.
   */
  async getFeedComments(
    params: GetMobileFeedCommentsParams,
  ): Promise<MobileSocialFeedCommentsPage> {
    const body: MobileServerPublicQueryRequest<'feed_comments'> = {
      type: 'feed_comments',
      root_item_id: params.rootItemId,
      cursor: params.cursor,
      anchor_reply_id: params.anchorReplyId,
      anchor_tip_item_id: params.anchorTipItemId,
      include_tips: true,
      limit: params.limit,
      session_id: params.sessionId,
      ...mapMobileSocialFeedReadParamsToServer(params),
    };
    return mapMobileSocialFeedCommentsPage(await this.publicQuery(body));
  }

  /**
   * Reads the full position lifecycle and creates or reuses a position session.
   * Retains ROI bases on the top-level position and nested position cards.
   * Unlike getPositionFeed, this includes lifecycle actions as well as published takes.
   * @param params - Position, optional takes-only filter, pagination, and read perspective. Paging requires
   * the original position session and viewer token, not a feed session.
   * @returns Position metrics, ordered action/take history, summary, trading hints, cursor, and reading session.
   * @throws {MobileServerFailureError} On invalid parameters, session mismatch or expiry, inaccessible content,
   * unavailable source data, or SOCIAL_FEED_HISTORY_TOO_LARGE when the initial directory exceeds capacity.
   * Restart with a new position session after expiry.
   * With HYPERLIQUID_UNAVAILABLE (6802) if the trades of a Hyperliquid position that closed before its trader was
   * tracked could not be loaded in time; a later retry can succeed.
   * @throws {MobileUnsupportedFeedItemError} If a timeline entry or take has an unsupported kind.
   */
  async getPositionHistory(
    params: GetMobilePositionHistoryParams,
  ): Promise<MobileSocialFeedPositionHistory> {
    const body: MobileServerPublicQueryRequest<'position_history'> = {
      type: 'position_history',
      position_id: params.positionId,
      takes_only: params.takesOnly,
      cursor: params.cursor,
      limit: params.limit,
      session_id: params.sessionId,
      ...mapMobileSocialFeedReadParamsToServer(params),
    };
    return mapMobileSocialFeedPositionHistory(await this.publicQuery(body));
  }

  /**
   * Reads the most recent 500 lifecycle actions, without authored text, drawings, or images.
   * ROI bases are omitted; funding basis and estimated liquidation metrics remain available.
   * Creates a new position session on every call. A null nextCursor means no pagination, not complete
   * history; use getPositionHistory with a fresh session for the full lifecycle. takeCount is always zero.
   * @param params - Position and read perspective; an existing viewer token may be reused.
   * @returns Position metrics, owner, recent actions, response-scope counts, trading hints, and a new session.
   * @throws {MobileServerFailureError} On invalid parameters, inaccessible content, unavailable data,
   * or SOCIAL_FEED_HISTORY_TOO_LARGE when the initial directory exceeds capacity.
   * With HYPERLIQUID_UNAVAILABLE (6802) if the trades of a Hyperliquid position that closed before its trader was
   * tracked could not be loaded in time; a later retry can succeed.
   * @throws {MobileUnsupportedFeedItemError} If a timeline entry or take has an unsupported kind.
   */
  async getPositionHistoryAll(
    params: GetMobilePositionHistoryAllParams,
  ): Promise<MobileSocialFeedPositionHistory> {
    const body: MobileServerPublicQueryRequest<'position_history_all'> = {
      type: 'position_history_all',
      position_id: params.positionId,
      ...mapMobileSocialFeedReadParamsToServer(params),
    };
    return mapMobileSocialFeedPositionHistory(await this.publicQuery(body));
  }

  /**
   * Reads published position thoughts with both nonblank text and a saved drawing, without signing.
   * Keeps descending drawing creation time / item UUID order; editing a drawing does not move the item.
   * Continue until nextCursor is null, even after an empty page. There is no 500-item total cap.
   * Keep positionId, limit, sessionId, and viewerToken unchanged when paging; omitted viewAs inherits
   * the session. History/feed sessions cannot be substituted. Refresh to include newly eligible content.
   * @param params - Position, page size, read perspective, and original thoughts-session credentials for paging.
   * @returns Complete thoughts and drawings in server order, a continuation cursor, and the reading session.
   * @throws {MobileServerFailureError} On invalid parameters, session mismatch/expiry, inaccessible content,
   * unavailable source data, or SOCIAL_FEED_HISTORY_TOO_LARGE when the initial directory exceeds capacity.
   * @throws {MobileUnsupportedFeedItemError} If an item is not a post or trade card.
   */
  async getPositionThoughts(
    params: GetMobilePositionThoughtsParams,
  ): Promise<MobileSocialFeedPositionThoughtsPage> {
    const body: MobileServerPublicQueryRequest<'position_thoughts'> = {
      type: 'position_thoughts',
      position_id: params.positionId,
      limit: params.limit,
      session_id: params.sessionId,
      cursor: params.cursor,
      ...mapMobileSocialFeedReadParamsToServer(params),
    };
    return mapMobileSocialFeedPositionThoughts(await this.publicQuery(body));
  }

  /**
   * Reads candles and action markers without creating a reading session.
   * Preserve the original range, interval, and read perspective when paging with nextBeforeMs.
   * @param params - Position, candle interval, half-open time range, pagination, and optional original session
   * and viewer token. An independent read omits both session credentials.
   * @returns Candles with decimal prices and x18 volume, action markers, a nullable liquidation line, and paging metadata.
   * @throws {MobileServerFailureError} On invalid parameters, session mismatch or expiry, inaccessible content,
   * or wholly unavailable chart sources. Partially available data is returned with its quality indicator.
   */
  async getPositionChart(
    params: GetMobilePositionChartParams,
  ): Promise<MobileSocialFeedPositionChart> {
    const body: MobileServerPublicQueryRequest<'position_chart'> = {
      type: 'position_chart',
      position_id: params.positionId,
      session_id: params.sessionId,
      interval: params.interval,
      range: { from_ms: params.range.fromMs, to_ms: params.range.toMs },
      before_ms: params.beforeMs,
      limit: params.limit,
      ...mapMobileSocialFeedReadParamsToServer(params),
    };
    return mapMobileSocialFeedPositionChart(await this.publicQuery(body));
  }

  /**
   * Reads active visitor counts and self-reported account previews without registering presence.
   * @param params - Position and optional viewing account, used only for preview relationship information.
   * @returns The visitor count, public account previews, and observation time; previews need not match the count.
   * @throws {MobileServerFailureError} On invalid parameters, an unavailable position, or unavailable source data.
   */
  async getPositionWatchers(
    params: GetMobilePositionWatchersParams,
  ): Promise<MobileSocialFeedWatchers> {
    const body: MobileServerPublicQueryRequest<'position_watchers'> = {
      type: 'position_watchers',
      position_id: params.positionId,
      view_as:
        params.viewAs === undefined
          ? undefined
          : subaccountToHex(params.viewAs),
    };
    return mapMobileSocialFeedWatchers(await this.publicQuery(body));
  }

  /**
   * Reads the token's latest registration generation and saved capabilities, including legacy v1 registrations.
   * @param params - Active Expo token credential; no wallet signature is needed.
   * @returns Saved generation as an opaque string and the complete capability declaration.
   * @throws {MobileServerFailureError} If the token is invalid or inactive (`INVALID_EXPO_TOKEN`).
   */
  async getNotificationRegistrationV2(
    params: GetMobileNotificationRegistrationV2Params,
  ): Promise<MobileNotificationRegistrationV2> {
    return mapMobileNotificationRegistrationV2(
      await this.publicQuery({
        type: 'notification_registration_v2',
        expo_token: params.expoToken,
      }),
    );
  }

  /**
   * Reads the wallet's full v2 settings document, including legacy preference mappings.
   * @param params - Active Expo token credential. Before displaying settings, compare the wallet returned by
   *   {@link MobileClient.getRegisteredWallet} with the connected wallet (case-insensitively).
   * @returns CamelCase settings with the current settings revision.
   * @throws {MobileServerFailureError} If the token is invalid or inactive (`INVALID_EXPO_TOKEN`).
   */
  async getNotificationSettingsV2(
    params: GetMobileNotificationSettingsV2Params,
  ): Promise<MobileNotificationSettingsV2> {
    return mapMobileNotificationSettingsV2(
      await this.publicQuery({
        type: 'notification_settings_v2',
        expo_token: params.expoToken,
      }),
    );
  }

  /*
  Signed queries
   */

  /**
   * Annotates exact Indexer collateral submissions, including partial pending results.
   * Indices are sent unchanged; the server rejects duplicates and invalid batches.
   * The target and outer sender must belong to the same wallet. A linked signer needs current
   * authorization for both subaccounts; an owner can query any subaccount of their wallet.
   *
   * This optional attribution query does not change Activity amounts, which come from Indexer.
   * Merge by submissionIdx within the same subaccount/product/direction, retain complete results, and
   * requery only pending indices with fresh outer authentication. A complete ordinary deposit may have
   * null deposit/ordinary amounts and a zero Tip total; it does not require retrying.
   * This method performs one request and leaves unknown amounts as null.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} If authentication, authorization, or the attribution query fails.
   * @throws {Error} If a subaccount cannot be encoded, wallet signing fails, or a transport or malformed
   * response error occurs outside a Mobile failure envelope.
   */
  async getTipCollateralMappings(
    params: GetMobileTipCollateralMappingsParams,
  ): Promise<MobileTipCollateralMappings> {
    const request = await this.getSignedRequest(
      'tips_history',
      params,
      mapMobileTipCollateralMappingsParamsToServer(params),
    );
    const response = await this.query(request);
    return mapMobileTipCollateralMappings(
      response as MobileServerTipCollateralMappingsResponse,
    );
  }

  /**
   * Reads one participant-visible Tip without marking it seen. Sender detail includes fees and Gateway
   * state; recipient detail includes seenAt and becomes readable after verified credit. A verified
   * creditedAtMs remains meaningful if the current status later becomes review_required.
   * For an uncredited sender, gateway.status accepted confirms sending even under review_required.
   * @throws {WalletNotProvidedError} If neither an owner wallet nor a linked signer is configured.
   * @throws {MobileServerFailureError} If authentication fails or the Tip is inaccessible (TIP_NOT_FOUND).
   * @throws {Error} If a participant cannot be decoded, signing fails, or the transport/response is invalid.
   */
  async getTipDetail(
    params: GetMobileTipDetailParams,
  ): Promise<MobileTipDetail> {
    const request = await this.getSignedRequest('tip_detail', params, {
      tip_id: params.tipId,
    });
    return mapMobileTipDetail(await this.query(request));
  }

  /**
   * Reads paginated Tip activity in server order: outgoing entries use submission time and incoming
   * entries use verified-credit time. With no subaccount filter, owners read their wallet and linked
   * signers read the outer sender's subaccount. Preserve the returned order and opaque cursor.
   * History rows omit Gateway state; use participant detail for uncredited sender review_required rows.
   * @throws {WalletNotProvidedError} If neither an owner wallet nor a linked signer is configured.
   * @throws {MobileServerFailureError} If authentication, scope, pagination, or availability checks fail.
   * @throws {Error} If a subaccount cannot be encoded/decoded, signing fails, or the response is invalid.
   */
  async getTipsHistory(
    params: GetMobileTipsHistoryParams,
  ): Promise<MobileTipsHistoryPage> {
    const request = await this.getSignedRequest(
      'tips_history',
      params,
      mapMobileTipsHistoryParamsToServer(params),
    );
    const response = await this.query(request);
    return mapMobileTipsHistoryPage(
      response as MobileServerTipsHistoryResponse,
    );
  }

  /**
   * Reads unseen verified-credit cards oldest first, including Tips subsequently placed under review.
   * Reading never acknowledges cards; call markTipsSeen only for cards actually displayed. The default
   * page size is ten and the maximum is fifty; a page length is not the total unseen count.
   * @throws {WalletNotProvidedError} If neither an owner wallet nor a linked signer is configured.
   * @throws {MobileServerFailureError} If authentication, pagination, or service availability checks fail.
   * @throws {Error} If a participant cannot be decoded, signing fails, or the transport/response is invalid.
   */
  async getReceivedTips(
    params: GetMobileReceivedTipsParams,
  ): Promise<MobileReceivedTipsPage> {
    const request = await this.getSignedRequest('received_tips', params, {
      cursor: params.cursor ?? null,
      limit: params.limit ?? null,
    });
    return mapMobileReceivedTipsPage(await this.query(request));
  }

  /**
   * Reads wallet market subscriptions and the signing Identity's enabled trader bells.
   * @param params - Wallet authentication context; no Expo token is needed.
   * @returns Subscriptions, import state, and the independent subscription revision.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} If authentication or the query fails.
   */
  async getNotificationSubscriptions(
    params: GetMobileNotificationSubscriptionsParams,
  ): Promise<MobileNotificationSubscriptions> {
    const request = await this.getSignedRequest(
      'notification_subscriptions',
      params,
      {},
    );
    return mapMobileNotificationSubscriptions(await this.query(request));
  }

  /**
   * Reads the signing Identity's Creator Rate and lifetime and claimable creator earnings.
   * @param params - Wallet authentication for an Identity Subaccount; isolated subaccounts are rejected.
   * @returns The active rate and x18 amounts; a new Creator gets the `default` rate and zero amounts.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} If authentication fails or the sender is an isolated subaccount.
   */
  async getCreatorEarningsSummary(
    params: GetMobileCreatorEarningsSummaryParams,
  ): Promise<MobileCreatorEarningsSummary> {
    const request = await this.getSignedRequest(
      'creator_earnings_summary',
      params,
      {},
    );
    return mapMobileCreatorEarningsSummary(await this.query(request));
  }

  /**
   * Reads private accepted notifications and first-seen timestamps without acknowledging them.
   * Omitted supportedTypes returns legacy types; an empty array returns no notifications.
   * Include supported Tip and Feed types explicitly to receive their notifications.
   * Explicit filters are typed to notification types this SDK can decode.
   * Keep the same type filter for every page in a cursor chain.
   * @param params - Wallet authentication, optional type filter, and cursor/page size (1-50, default 20).
   * @returns A camelCase page; discard cached pages and cursors when switching wallets.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} If authentication or pagination validation fails.
   * @throws {MobileUnsupportedNotificationRouteError} If a notification has an unsupported route name.
   */
  async getNotificationInboxV2(
    params: GetMobileNotificationInboxV2Params,
  ): Promise<MobileNotificationInboxV2> {
    const request = await this.getSignedRequest(
      'notification_inbox_v2',
      params,
      mapMobileNotificationInboxV2ParamsToServer(params),
    );
    return mapMobileNotificationInboxV2(await this.query(request));
  }

  /*
  Public executes
   */

  /**
   * Unregisters an Expo push token, stopping delivery to that device. Unsigned, so it still works at logout
   * when a wallet signature may no longer be obtainable. Idempotent: unregistering an inactive or unknown
   * well-formed token succeeds.
   *
   * A registration that commits after this call re-activates the token, so stop or await any in-flight
   * {@link MobileClient.registerExpoToken} before unregistering.
   *
   * @throws {MobileServerFailureError} With error code `INVALID_EXPO_TOKEN` if the token is malformed.
   */
  async unregisterExpoToken(
    params: MobileUnregisterExpoTokenParams,
  ): Promise<MobileServerSuccessResponse> {
    const body: MobileServerPublicExecuteRequest<'unregister_expo_token'> = {
      type: 'unregister_expo_token',
      expo_token: params.expoToken,
    };
    return this.publicExecute(body);
  }

  /**
   * Replaces the push notification preferences of the wallet that owns the given Expo push token. Possession
   * of an active token is the credential rather than a signature, so anyone holding the token can overwrite
   * that wallet's preferences. The backend requires `schemaVersion` of 1, exactly one entry per known
   * category, and empty `scopes` on every entry.
   *
   * Writes are last-write-wins on commit order rather than ordered by a client nonce, so callers must
   * serialize their own preference writes.
   *
   * @throws {MobileServerFailureError} With error code `INVALID_PREFERENCES` if those rules are violated, or
   * `INVALID_EXPO_TOKEN` if the token is malformed or is not currently registered to a wallet.
   * @deprecated Use {@link updateNotificationSettingsV2} instead.
   */
  async updateNotificationPreferences(
    params: MobileUpdateNotificationPreferencesParams,
  ): Promise<MobileServerSuccessResponse> {
    const body: MobileServerPublicExecuteRequest<'update_preferences'> = {
      type: 'update_preferences',
      expo_token: params.expoToken,
      preferences: mapMobileNotificationPreferencesToServer(params.preferences),
    };
    return this.publicExecute(body);
  }

  /**
   * Replaces the nine original v2 settings using optimistic concurrency; legacy preferences are synced.
   * Omit `likesAndReplies` or `creatorEarnings` to keep its saved value. Send false to disable it.
   * @param params - Active Expo token, latest settings revision, and replacement settings.
   * @returns The saved settings document with its incremented revision.
   * @throws {MobileServerFailureError} On invalid token/settings or revision conflict (`NOTIFICATION_REVISION_CONFLICT`). Re-read and
   * merge only the user's current change before retrying; never blindly replay a stale document.
   */
  async updateNotificationSettingsV2(
    params: MobileUpdateNotificationSettingsV2Params,
  ): Promise<MobileNotificationSettingsV2> {
    return mapMobileNotificationSettingsV2(
      await this.publicExecute({
        type: 'update_notification_settings_v2',
        expo_token: params.expoToken,
        expected_revision: params.expectedRevision,
        settings: mapMobileNotificationSettingsToServer(params.settings),
      }),
    );
  }

  /**
   * Reports views for posts, trade cards, comments, and replies without signing.
   * Pass the viewer credential from a read session to record seen state as well as view counts.
   * Duplicate IDs count once within a request; another request increments them again. Only supplied IDs
   * count, not their parents. Missing, deleted, unpublished, excluded, or unsupported targets are skipped.
   * A successful response does not identify skipped items. Read interaction.viewCount for current counts.
   * This operation is not idempotent: retrying an uncertain result may count twice. No automatic retry is made.
   * On 6312, open a fresh read with the current viewer token and use the returned token for further reports.
   * @param params - The 1–50 canonical lowercase item UUIDs and optional opaque viewer credential.
   * @returns Only the success status, even when every target was skipped.
   * @throws {MobileServerFailureError} On invalid parameters, expired viewer token, disabled writes, rate limiting, or unavailable data.
   */
  async recordFeedViews(
    params: MobileRecordFeedViewsParams,
  ): Promise<MobileServerSuccessResponse> {
    const body: MobileServerPublicExecuteRequest<'record_feed_views'> = {
      type: 'record_feed_views',
      item_ids: params.itemIds,
      ...(params.viewerToken === undefined
        ? {}
        : { viewer_token: params.viewerToken }),
    };
    return this.publicExecute(body);
  }

  /**
   * Registers, renews, or leaves a page lease without signing or authenticating the displayed account.
   * Omitting watcherSubaccount preserves its value; null clears it. This operation does not record item views.
   * @param params - Authorized position, original session and viewer token, page-scoped viewSessionId,
   * lease state, and optional self-reported display account. Retain viewSessionId for the lifetime of the page.
   * @returns Visitor count, public previews, recommended heartbeat interval, and remaining lease lifetime.
   * @throws {MobileServerFailureError} On invalid parameters, session mismatch or expiry, or an inaccessible
   * position. Rejected requests leave leases unchanged; acquire a new reading session after expiry.
   */
  async setPositionPresence(
    params: MobilePositionPresenceParams,
  ): Promise<MobileSocialFeedPresence> {
    const body: MobileServerPublicExecuteRequest<'position_presence'> = {
      type: 'position_presence',
      position_id: params.positionId,
      session_id: params.sessionId,
      view_session_id: params.viewSessionId,
      state: params.state,
      viewer_token: params.viewerToken,
      ...(params.watcherSubaccount === undefined
        ? {}
        : {
            watcher_subaccount:
              params.watcherSubaccount === null
                ? null
                : subaccountToHex(params.watcherSubaccount),
          }),
    };
    return mapMobileSocialFeedPresence(await this.publicExecute(body));
  }

  /*
  Signed executes
   */

  /**
   * Updates the biography, or clears it when the text is whitespace-only.
   *
   * Serialize this with {@link MobileClient.setAvatar}, {@link MobileClient.setUsername} and
   * {@link MobileClient.setPrivateMode} for the same subaccount: all share the identity update nonce.
   *
   * @throws {MobileServerFailureError} With `INVALID_BIO` for exceeding `MOBILE_BIO_MAX_LENGTH` or null
   * characters, `INVALID_IDENTITY_TARGET` for an isolated subaccount, or `STALE_IDENTITY_UPDATE` when a
   * later write has committed (re-read the profile before retrying).
   */
  async setBio(
    params: MobileSetBioParams,
  ): Promise<MobileServerSuccessResponse> {
    const signedRequest = await this.getSignedRequest('set_bio', params, {
      bio: params.bio,
    });
    return this.execute(signedRequest);
  }

  /**
   * Creates a short-lived upload grant. The caller uploads an image meeting {@link MobileAvatarUpload}'s requirements;
   * file access and transport remain platform-specific. This does not change the saved avatar.
   *
   * @throws {MobileServerFailureError} With `INVALID_AVATAR` for a zero or oversized upload,
   * `INVALID_IDENTITY_TARGET` for an isolated subaccount, or `SERVICE_UNAVAILABLE` when storage is unavailable.
   */
  async createAvatarUpload(
    params: MobileCreateAvatarUploadParams,
  ): Promise<MobileAvatarUpload> {
    const signedRequest = await this.getSignedRequest(
      'create_avatar_upload',
      params,
      { content_length: params.contentLength },
    );
    const data = await this.execute(signedRequest);
    return mapMobileAvatarUpload(data);
  }

  /**
   * Publishes a preset/staged upload, or clears the saved avatar when avatar is null.
   * Uploaded JPEG/PNG images must be square, at most 4096 × 4096 pixels, and within
   * `MOBILE_AVATAR_MAX_UPLOAD_BYTES`. A successful PUT can still fail this publication check.
   *
   * Serialize identity writes for the same subaccount; see {@link MobileClient.setBio}.
   *
   * @throws {MobileServerFailureError} With `INVALID_AVATAR` for an invalid preset, staging key, or image,
   * `INVALID_IDENTITY_TARGET` for an isolated subaccount, `SERVICE_UNAVAILABLE` when storage is unavailable,
   * or `STALE_IDENTITY_UPDATE` when a later write has committed (re-read the profile before retrying).
   */
  async setAvatar(
    params: MobileSetAvatarParams,
  ): Promise<MobileServerSuccessResponse> {
    const signedRequest = await this.getSignedRequest('set_avatar', params, {
      avatar: mapMobileAvatarSelectionToServer(params.avatar),
    });
    return this.execute(signedRequest);
  }

  /**
   * Sets a subaccount's username, derived from the given display name. Upserts: the same call claims a first
   * username and renames an existing one, so callers never need to read the current identity first.
   *
   * Serialize identity writes for the same subaccount; see {@link MobileClient.setBio}.
   *
   * @throws {MobileServerFailureError} With error code `INVALID_DISPLAY_NAME` if the display name violates
   * `MOBILE_DISPLAY_NAME_PATTERN`, `USERNAME_UNAVAILABLE` if the derived username is reserved or already
   * taken by another subaccount, `INVALID_IDENTITY_TARGET` if the sender is in the engine-created isolated
   * namespace, or `STALE_IDENTITY_UPDATE` if another identity write for this subaccount committed with a
   * later nonce (re-read the identity before retrying).
   */
  async setUsername(
    params: MobileSetUsernameParams,
  ): Promise<MobileServerSuccessResponse> {
    const signedRequest = await this.getSignedRequest('set_username', params, {
      display_name: params.displayName,
    });
    return this.execute(signedRequest);
  }

  /**
   * Sets whether a subaccount's profile is private.
   * Serialize identity writes for the same subaccount; see {@link MobileClient.setBio}.
   */
  async setPrivateMode(
    params: MobileSetPrivateModeParams,
  ): Promise<MobileServerSuccessResponse> {
    const signedRequest = await this.getSignedRequest(
      'set_private_mode',
      params,
      { private_mode: params.privateMode },
    );
    return this.execute(signedRequest);
  }

  /**
   * Resolves the recipient's DDA, signs a net USDT0 withdrawal with the Engine owner wallet, and
   * submits it once through Mobile. The amount uses native USDT0 units (six decimals).
   * No signed request is retained or retried. Show failed receipts as failed; on a thrown error,
   * direct the user to Tip history instead of resending automatically.
   *
   * @throws {WalletNotProvidedError} If the Engine has no owner wallet or Mobile has no signing wallet.
   * @throws {MobileServerFailureError} If Mobile rejects the submission before admission.
   * @throws {Error} If Engine/Indexer clients are missing, the recipient DDA is zero, or lookup,
   * owner signing, or submission fails.
   */
  async sendTip(params: MobileSendTipParams): Promise<MobileSubmitTipResult> {
    const { engineClient, indexerClient } = this.opts;
    if (!engineClient || !indexerClient) {
      throw new Error('sendTip requires engineClient and indexerClient.');
    }
    const { amount, ...tipParams } = params;
    const { address: recipientDda } = await indexerClient.getSubaccountDDA({
      subaccount: params.recipientSubaccount,
    });
    if (recipientDda === zeroAddress) {
      // A zero sendTo withdraws to the owner instead of the intended Tip recipient.
      throw new Error('Invalid tip recipient');
    }
    const { tx, signature } =
      await engineClient.payloadBuilder.buildWithdrawCollateralV2Payload({
        subaccountOwner: params.subaccountOwner,
        subaccountName: params.subaccountName,
        productId: QUOTE_PRODUCT_ID,
        amount,
        sendTo: recipientDda,
        appendix: 0,
        spotLeverage: false,
        maxFeeX18: params.maxFeeX18,
        chainId: params.chainId,
        verifyingAddr: params.verifyingAddr,
      });
    return this.submitTip({
      ...tipParams,
      withdrawal: tx,
      withdrawalSignature: signature,
    });
  }

  /**
   * Submits an already owner-signed cash withdrawal through Mobile's Tip flow.
   * Use getTipDetail for participant progress and getTipsHistory for activity.
   * The outer Mobile authorization may use the linked signer, while the inner withdrawal must be signed
   * by the owner of the same subaccount. This method never dispatches an Engine withdrawal directly.
   *
   * Use {@link sendTip} to build and submit a new owner-signed withdrawal once, without
   * retaining signed requests, replaying them, or automatically reconfirming fees. Show a resolved
   * receipt's progress or completion; show `failed`, including `FEE_TOO_LOW`, as failed. Sending a new
   * Tip after a failed receipt requires a fresh fee quote, user confirmation, and new owner signature.
   * If any step throws, direct the user to Tip history instead of resending automatically. An absent
   * history record does not prove that the original submission was not accepted.
   *
   * The low-level protocol separately supports explicit recovery using the original withdrawal, inner
   * signature, business fields, and confirmed fee cap after a lost response. Increase the cap only after
   * explicit user confirmation of a `failed` result whose processingReason is `FEE_TOO_LOW`, passing
   * that result's version as expectedVersion with the original withdrawal.
   * A sending result, or review_required with gateway.status accepted, confirms the sender's withdrawal.
   * @param params - Mobile authorization, recipient, card details, owner-signed withdrawal, and confirmed cap.
   * @returns Durable Tip identity and business state, including synchronous Gateway rejections.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} On pre-admission validation, authentication, balance, service, or
   * submission conflicts. A rejected Gateway attempt after admission is returned as a business result.
   * @throws {Error} If a subaccount cannot be encoded, wallet signing fails, or a transport or malformed
   * response error occurs outside a Mobile failure envelope.
   */
  async submitTip(
    params: MobileSubmitTipParams,
  ): Promise<MobileSubmitTipResult> {
    const request = await this.getSignedRequest(
      'submit_tip',
      params,
      mapMobileSubmitTipParamsToServer(params),
    );
    return mapMobileSubmitTipResult(await this.execute(request));
  }

  /**
   * Claims all of the signing Identity's claimable creator earnings into its Endpoint margin balance. The
   * service pays the gas. Retrying with the same `claimId` returns the original claim, and a new `claimId`
   * while a claim is processing returns that open claim.
   * @param params - Wallet authentication for an Identity Subaccount and a lowercase UUID v4 claim ID.
   * @returns The admitted or open claim; read {@link MobileClient.getCreatorEarningsSummary} for its progress.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} With `CREATOR_CLAIM_BELOW_MINIMUM`, `CREATOR_PAYOUTS_UNAVAILABLE`,
   * `CREATOR_CLAIM_CONFLICT`, `CREATOR_CLAIM_UNDER_REVIEW`, `INVALID_CREATOR_REQUEST` or
   * `INVALID_IDENTITY_TARGET`.
   */
  async claimCreatorEarnings(
    params: MobileClaimCreatorEarningsParams,
  ): Promise<MobileCreatorClaim> {
    const request = await this.getSignedRequest(
      'claim_creator_earnings',
      params,
      { claim_id: params.claimId },
    );
    const { claim } = await this.execute(request);
    return mapMobileCreatorClaim(claim);
  }

  /**
   * Claims the tracked Hyperliquid profile of the signing Identity's own wallet, which links the profile to
   * that Identity. Repeating the claim succeeds with `created: false`. A link cannot be removed.
   * @param params - Wallet authentication for a non-isolated Identity Subaccount.
   * @returns The tracked profile's subaccount, the claiming Identity and whether the link is new.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} With `TRACKED_PROFILE_NOT_FOUND` if the wallet has no tracked profile,
   * `TRACKED_PROFILE_LINKED_TO_OTHER_ACCOUNT` if the profile is linked to another account of this wallet, or
   * `INVALID_IDENTITY_TARGET` if the sender is an isolated subaccount.
   */
  async claimHyperliquidProfile(
    params: MobileClaimHyperliquidProfileParams,
  ): Promise<MobileClaimHyperliquidProfileResult> {
    const request = await this.getSignedRequest(
      'claim_hyperliquid_profile',
      params,
      {},
    );
    return mapMobileClaimHyperliquidProfileResult(await this.execute(request));
  }

  /**
   * Explicitly acknowledges one to fifty displayed Tip IDs as the recipient. The server deduplicates,
   * validates the whole batch, and preserves the first seen timestamp. Missing/inaccessible/uncredited
   * records fail with TIP_NOT_FOUND and leave the entire batch unchanged. No read calls this implicitly.
   * @throws {WalletNotProvidedError} If neither an owner wallet nor a linked signer is configured.
   * @throws {MobileServerFailureError} If the batch, authentication, recipient access, or service fails.
   * @throws {Error} If signing fails or a transport/malformed response error occurs.
   */
  async markTipsSeen(
    params: MobileMarkTipsSeenParams,
  ): Promise<MobileServerSuccessResponse> {
    const request = await this.getSignedRequest('mark_tips_seen', params, {
      tip_ids: [...params.tipIds],
    });
    return this.execute(request);
  }

  /**
   * Explicitly acknowledges one to fifty displayed notification IDs. The server deduplicates and records
   * the first seen time atomically; any unknown, inaccessible, or unaccepted ID fails the batch with 6204.
   * This is independent of markTipsSeen and product analytics events.
   * @throws {WalletNotProvidedError} If neither an owner wallet nor a linked signer is configured.
   * @throws {MobileServerFailureError} If the batch, authentication, access, or service fails.
   * @throws {Error} If signing fails or a transport/malformed response error occurs.
   */
  async markNotificationsSeen(
    params: MobileMarkNotificationsSeenParams,
  ): Promise<MobileServerSuccessResponse> {
    const request = await this.getSignedRequest(
      'mark_notifications_seen',
      params,
      {
        notification_ids: [...params.notificationIds],
      },
    );
    return this.execute(request);
  }

  /**
   * Registers an Expo push token for the wallet, transferring active ownership of the token if another
   * wallet had registered it. Each registration advances its generation and cancels old pending deliveries.
   * This legacy method replaces capabilities with v1; use registerExpoTokenV2 consistently after upgrading.
   *
   * @throws {MobileServerFailureError} With error code `INVALID_EXPO_TOKEN` if the token is not a valid Expo
   * push token, or `INVALID_DEVICE_METADATA` if `locale` (max 35 chars) or `appVersion` (max 64 chars) is
   * too long.
   * @deprecated Use {@link registerExpoTokenV2} instead.
   */
  async registerExpoToken(
    params: MobileRegisterExpoTokenParams,
  ): Promise<MobileServerSuccessResponse> {
    const signedRequest = await this.getSignedRequest(
      'register_expo_token',
      params,
      {
        expo_token: params.expoToken,
        platform: params.platform,
        locale: params.locale ?? null,
        app_version: params.appVersion ?? null,
      },
    );
    return this.execute(signedRequest);
  }

  /**
   * Registers a device with its actual v2 capabilities; do not use repeated registration as a heartbeat.
   * @param params - Wallet authentication, Expo token, metadata, and supported notification types/routes.
   * @returns Success only; query registration separately for its new generation.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} On `INVALID_EXPO_TOKEN`, `INVALID_DEVICE_METADATA`,
   * `NOTIFICATION_DEVICE_LIMIT` when the wallet already has 32 active devices, or authentication errors.
   */
  async registerExpoTokenV2(
    params: MobileRegisterExpoTokenV2Params,
  ): Promise<MobileServerSuccessResponse> {
    const request = await this.getSignedRequest(
      'register_expo_token_v2',
      params,
      {
        expo_token: params.expoToken,
        platform: params.platform,
        locale: params.locale ?? null,
        app_version: params.appVersion ?? null,
        capabilities: mapMobileNotificationCapabilitiesToServer(
          params.capabilities,
        ),
      },
    );
    return this.execute(request);
  }

  /**
   * Applies exactly one bell, market, or one-time favorites-import operation.
   * @param params - Wallet authentication and subscription update with the latest subscription revision.
   * @returns Success only; re-query subscriptions for the new revision even after a repeated ON/OFF.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} On `NOTIFICATION_REVISION_CONFLICT`, `INVALID_NOTIFICATION_REQUEST`, or
   * `INVALID_IDENTITY_TARGET`.
   */
  async updateNotificationSubscriptions(
    params: MobileUpdateNotificationSubscriptionsParams,
  ): Promise<MobileServerSuccessResponse> {
    const request = await this.getSignedRequest(
      'update_notification_subscriptions',
      params,
      mapMobileNotificationSubscriptionsUpdateToServer(params.update),
    );
    return this.execute(request);
  }

  /**
   * Atomically records 1-50 analytics events after the user has consented to analytics.
   * @param params - Wallet authentication and events with stable UUIDs and actual millisecond timestamps.
   * @returns Success only; reuse event IDs on retries. Notification clicks do not mark an inbox item as read.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} If any event, timestamp, batch size, or notification ownership is invalid.
   */
  async recordProductEvents(
    params: MobileRecordProductEventsParams,
  ): Promise<MobileServerSuccessResponse> {
    const request = await this.getSignedRequest(
      'record_product_events',
      params,
      { events: params.events.map(mapMobileProductEventToServer) },
    );
    return this.execute(request);
  }

  /**
   * Sets whether the signing subaccount follows a Profile. Both directions are idempotent: following again
   * keeps the original relationship creation time, so it does not move the account in recency order, and
   * unfollowing a relationship that does not exist succeeds with `isFollowing: false`. Unfollowing deletes
   * the relationship rather than deactivating it, so a later follow gets a new creation time and moves the
   * account to the front of recency order.
   *
   * Only `isFollowing: true` is checked against the canonical Query DB subaccount index, so unfollowing still
   * works while that index lags.
   *
   * @throws {MobileServerFailureError} With error code `INVALID_FOLLOW_TARGET` if the target is the sender or
   * either party is isolated, `FOLLOWER_NOT_ELIGIBLE` if the sender is not yet in the canonical Query DB
   * subaccount index, or `FOLLOWING_NOT_FOUND` if the target is not. Both index errors are transient for an
   * account that is being recorded, so they are retryable after catch-up — unlike `INVALID_FOLLOW_TARGET`.
   */
  async setFollow(
    params: MobileSetFollowParams,
  ): Promise<MobileFollowMutationResult> {
    const signedRequest = await this.getSignedRequest('set_follow', params, {
      subaccount: subaccountToHex(params.target),
      is_following: params.isFollowing,
    });
    const data = await this.execute(signedRequest);
    return mapMobileFollowMutationResult(data);
  }

  /**
   * Sets whether the signing subaccount follows each of up to `MOBILE_FOLLOW_BATCH_MAX_SIZE` (25) Profiles in
   * one signed request, which costs far less of the shared IP rate limit than one {@link MobileClient.setFollow}
   * per target. The server validates the whole list before writing and commits every target in one database
   * transaction, so the batch either fully applies or changes nothing. Each target has the same idempotent
   * semantics as `setFollow`, so resending a batch is safe.
   *
   * Targets are lowercased before signing but not deduplicated, and two spellings of one subaccount are a
   * duplicate. Longer lists must be split by the caller; each request commits on its own, so earlier chunks
   * stay applied when a later one fails.
   *
   * @returns One result per target, in request order, carrying each target's post-commit follower count.
   * @throws {MobileServerFailureError} With error code `INVALID_FOLLOW_BATCH` if `targets` is empty, holds
   * duplicates, or exceeds the maximum, or `INVALID_FOLLOW_TARGET` if any target is the sender or either party
   * is isolated. Either rejects the whole batch before any write, so do not retry it unchanged.
   */
  async setFollowBatch(
    params: MobileSetFollowBatchParams,
  ): Promise<MobileFollowBatchResultItem[]> {
    const signedRequest = await this.getSignedRequest(
      'set_follow_batch',
      params,
      {
        subaccounts: params.targets.map(subaccountToHex),
        is_following: params.isFollowing,
      },
    );
    const data = await this.execute(signedRequest);
    return mapMobileFollowBatchResult(data);
  }

  /**
   * Publishes text, a drawing, or both atomically using the signed author identity.
   * For an idempotent retry, reuse clientRequestId and the exact original content with a valid signature.
   * The SDK does not trim text or reformat the signed drawing JSON.
   * @param params - Author subaccount and signing options, request UUID, owned position, original text and
   * mentions, plus an optional trusted action and original drawing JSON.
   * @returns The published item, including authoritative interaction state and any drawing or comment preview.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} On authentication, ownership, eligibility, content, mention, or drawing
   * errors, or `SOCIAL_FEED_REQUEST_CONFLICT` when a request UUID is reused with different content. Do not
   * change an earlier request to retry it; use a new UUID for a genuinely new publication.
   * @throws {MobileUnsupportedFeedItemError} If the service returns an unsupported item kind.
   */
  async createFeedPost(
    params: MobileCreateFeedPostParams,
  ): Promise<MobileSocialFeedItem> {
    const request = await this.getSignedRequest('create_feed_post', params, {
      client_request_id: params.clientRequestId,
      position_id: params.positionId,
      action_id: params.actionId,
      text: params.text,
      mentions: params.mentions.map(mapMobileSocialFeedMentionToServer),
      drawing_data_json: params.drawingDataJson,
      image_ids: params.imageIds,
      image_urls: params.imageUrls,
      external_image_dimensions: params.externalImageDimensions,
    });
    return mapMobileSocialFeedItem((await this.execute(request)).item);
  }

  /**
   * Uploads one static JPEG/PNG for a later {@link createFeedPost} via multipart execute.
   * The whole HTTP request must stay within 2 MiB including signature overhead; upload one file per call
   * and bind up to nine ready IDs at publication. There is no complete/PUT step — success means ready.
   * @param params - Author subaccount and signing options, plus the original file bytes.
   * @returns Ready image metadata, including original and thumbnail paths.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {RangeError} If the complete multipart request exceeds {@link MOBILE_FEED_IMAGE_MAX_REQUEST_BYTES}.
   * @throws {MobileServerFailureError} On authentication, format/size/hash errors (`INVALID_SOCIAL_FEED_IMAGE`),
   * or when publishing is disabled (`SERVICE_UNAVAILABLE`), or image storage is unavailable
   * (`SOCIAL_FEED_DATA_UNAVAILABLE`, 6320, HTTP 503).
   */
  async createFeedPostImageUpload(
    params: MobileCreateFeedImageUploadParams,
  ): Promise<MobileSocialFeedUploadedImage> {
    return this.createFeedImageUpload('create_feed_post_image_uploads', params);
  }

  /**
   * Uploads one static JPEG/PNG for a later {@link createFeedComment} via multipart execute.
   * Same size and readiness rules as {@link createFeedPostImageUpload}; comment text remains required.
   * @param params - Author subaccount and signing options, plus the original file bytes.
   * @returns Ready image metadata, including original and thumbnail paths.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {RangeError} If the complete multipart request exceeds {@link MOBILE_FEED_IMAGE_MAX_REQUEST_BYTES}.
   * @throws {MobileServerFailureError} On authentication, format/size/hash errors (`INVALID_SOCIAL_FEED_IMAGE`),
   * or when comments are disabled (`SERVICE_UNAVAILABLE`), or image storage is unavailable
   * (`SOCIAL_FEED_DATA_UNAVAILABLE`, 6320, HTTP 503).
   */
  async createFeedCommentImageUpload(
    params: MobileCreateFeedImageUploadParams,
  ): Promise<MobileSocialFeedUploadedImage> {
    return this.createFeedImageUpload(
      'create_feed_comment_image_uploads',
      params,
    );
  }

  /**
   * First attaches a drawing to an owned post or trade card while the author still holds its position.
   * The original JSON is signed unchanged; false and zero are valid drawing documents.
   * For an exact retry after a timeout, generate a nonce up front with {@link getMobileNonce} and reuse
   * that nonce and the original JSON before its receive deadline. A fresh nonce is not an exact replay.
   * The nonce is ignored when a Login Session covers the sender, so this retry guarantee only holds for
   * signed requests.
   * If a retry returns `SOCIAL_FEED_DRAWING_EXISTS`, use {@link getFeedChartDrawing} to confirm that the
   * stored data matches the intended drawing before treating the original create as successful.
   * @param params - Author subaccount and signing options, parent item, and complete original drawing JSON.
   * @returns The parent ID and updated version together with the stored drawing.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} On authentication, ownership, eligibility, or invalid/oversized drawing
   * errors, an unavailable parent, or `SOCIAL_FEED_DRAWING_EXISTS` for a conflicting existing drawing.
   * Read the existing drawing and use updateFeedChartDrawing when replacement is intended.
   */
  async createFeedChartDrawing(
    params: MobileFeedChartDrawingParams,
  ): Promise<MobileSocialFeedDrawingMutationResult> {
    const request = await this.getSignedRequest(
      'create_feed_chart_drawing',
      params,
      { item_id: params.itemId, data_json: params.dataJson },
    );
    return mapMobileSocialFeedDrawingMutationResult(
      await this.execute(request),
    );
  }

  /**
   * Replaces an existing drawing, including after the associated position has closed.
   * Serialize writes per item and preserve the original JSON text when retrying.
   * @param params - Author subaccount and signing options, parent item, and complete replacement JSON.
   * @returns The parent ID and updated version together with the stored replacement drawing.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} On authentication, ownership, or invalid/oversized drawing errors, an
   * unavailable parent or drawing, or `STALE_SOCIAL_FEED_DRAWING_UPDATE`. Re-read the drawing before retrying
   * a stale or conflicting update instead of blindly replacing newer content.
   */
  async updateFeedChartDrawing(
    params: MobileFeedChartDrawingParams,
  ): Promise<MobileSocialFeedDrawingMutationResult> {
    const request = await this.getSignedRequest(
      'update_feed_chart_drawing',
      params,
      { item_id: params.itemId, data_json: params.dataJson },
    );
    return mapMobileSocialFeedDrawingMutationResult(
      await this.execute(request),
    );
  }

  /**
   * Publishes a comment or reply atomically; an invalid position attachment rejects the entire request.
   * For an idempotent retry, reuse clientRequestId and the unmodified text, mentions, attachment, and
   * image URLs and dimensions, including their order and whether optional fields were provided.
   * @param params - Author subaccount and signing options, request UUID, root item, original nonblank text
   * and mentions, plus an optional reply target in the same thread and currently owned position attachment.
   * @returns The created reply and authoritative root comment count; this write does not create a reading session.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} On authentication, inaccessible content, invalid text/mentions/reply
   * relationships, an ineligible attachment, or `SOCIAL_FEED_REQUEST_CONFLICT`. Correct invalid input before
   * a new submission, and never reuse an existing request UUID with different content.
   */
  async createFeedComment(
    params: MobileCreateFeedCommentParams,
  ): Promise<MobileSocialFeedCommentResult> {
    const request = await this.getSignedRequest('create_feed_comment', params, {
      client_request_id: params.clientRequestId,
      root_item_id: params.rootItemId,
      reply_to_item_id: params.replyToItemId,
      text: params.text,
      mentions: params.mentions.map(mapMobileSocialFeedMentionToServer),
      attached_position_id: params.attachedPositionId,
      image_ids: params.imageIds,
      image_urls: params.imageUrls,
      external_image_dimensions: params.externalImageDimensions,
    });
    return mapMobileSocialFeedCommentResult(await this.execute(request));
  }

  /**
   * Sets or clears a signed user's like without requiring an open position.
   * Serialize mutations per item and author. Retrying the same isLiked state with a fresh nonce is safe
   * when no newer change intervenes; an unchanged state does not increment the count or version again.
   * Pass the original nonce on a retry before its deadline to avoid overwriting a newer change from
   * another device. Re-read the current state if that retry conflicts.
   * The nonce is ignored when a Login Session covers the sender, so this retry guarantee only holds for
   * signed requests.
   * @param params - Acting subaccount and signing options, interactive item, and desired like state.
   * @returns The applied like state, authoritative count, and item version after the mutation.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} On authentication errors, inaccessible or non-interactive content,
   * or `STALE_SOCIAL_FEED_LIKE_UPDATE`. Re-read the current state before submitting a new mutation after a conflict.
   */
  async setFeedLike(
    params: MobileSetFeedLikeParams,
  ): Promise<MobileSocialFeedLikeResult> {
    const request = await this.getSignedRequest('set_feed_like', params, {
      item_id: params.itemId,
      is_liked: params.isLiked,
    });
    return mapMobileSocialFeedLikeResult(await this.execute(request));
  }

  /**
   * Links the orders of one `place_orders` call to the post or trade card they were placed from, so the
   * item's Creator earns a share of their taker fees. Send it after `place_orders` succeeds, never in the order path.
   * The response only checks the item and its author. Whether an order earns is decided later from its fills, and
   * only the app enforces the post-open window and last-post-wins. Replaying the same digests for the same item is
   * safe and returns `duplicate`.
   *
   * @param params - Trading subaccount and signing options, the item UUID, and 1 to 50 order digests.
   * @returns One outcome per digest, in request order, and whether the program is switched on.
   * @throws {WalletNotProvidedError} If neither a linked signer nor a default wallet is configured.
   * @throws {MobileServerFailureError} On authentication errors or a malformed digest list.
   */
  async attributeOrders(
    params: MobileAttributeOrdersParams,
  ): Promise<MobileAttributeOrdersResult> {
    const request = await this.getSignedRequest('attribute_orders', params, {
      item_id: params.itemId,
      order_digests: params.orderDigests,
    });
    return mapMobileAttributeOrdersResult(await this.execute(request));
  }

  /*
  Base Fns
   */

  // Returns the request narrowed to `type` so `execute` can infer its response from the request it is given,
  // instead of being told the type a second time at the call site.
  // With a stored Login Session that covers the sender the body carries no `signature` or `nonce`, and
  // `query` / `execute` send it with the Bearer token instead.
  protected async getSignedRequest<T extends MobileSignedInner['type']>(
    type: T,
    params: MobileSignedRequestParams,
    innerParams: MobileSignedInnerParams<T>,
  ): Promise<MobileAuthenticatedRequest<MobileSignedInnerByType<T>>> {
    const inner = {
      type,
      ...innerParams,
    } as unknown as MobileSignedInnerByType<T>;

    const subaccount: Subaccount = {
      subaccountOwner: params.subaccountOwner,
      subaccountName: params.subaccountName,
    };
    const loginSession = this.opts.loginSession?.getSession();
    if (
      loginSession &&
      getMobileLoginSessionCoversSubaccount(loginSession.session, subaccount)
    ) {
      const request = {
        ...(canonicalizeMobileInner(inner) as MobileSignedInnerByType<T>),
        sender: subaccountToHex(subaccount),
      };
      this.loginSessionByRequest.set(request, loginSession);
      return request;
    }

    // Use the linked signer if provided, otherwise use the default signer provided to the client
    const walletClient =
      this.opts.linkedSignerWalletClient ?? this.opts.walletClient;

    if (walletClient == null) {
      throw new WalletNotProvidedError();
    }

    return buildSignedMobileRequest({
      ...params,
      nonce: params.nonce ?? this.getDefaultNonce(),
      walletClient,
      inner,
    });
  }

  // Default nonce for a signed request, from `opts.getNowTimeMillis` when it is set
  private getDefaultNonce() {
    return getMobileNonce(
      (this.opts.getNowTimeMillis?.() ?? Date.now()) +
        MOBILE_NONCE_DEFAULT_WINDOW_MS,
    );
  }

  // Spelled out as an intersection rather than `MobileServerPublicQueryRequest<T>`: the latter is an indexed
  // access on a mapped type, which is not an inference site, so `T` would always widen to the full union.
  protected async publicQuery<T extends MobileServerPublicQueryRequestType>(
    body: { type: T } & MobileServerPublicQueryRequestByType[T],
  ): Promise<MobileServerPublicQuerySuccessResponse<T>> {
    const response = await this.axiosInstance.post<unknown>(
      `${this.opts.url}/public_query`,
      body,
    );

    this.checkResponseStatus(response);
    this.checkServerStatus(response);

    // checkServerStatus throws on failure responses so the cast to the success response is acceptable here
    return response.data as MobileServerPublicQuerySuccessResponse<T>;
  }

  protected async publicGetBytes(
    url: string,
    headers: Record<string, string>,
  ): Promise<Uint8Array> {
    const response = await this.axiosInstance.get<ArrayBuffer>(url, {
      responseType: 'arraybuffer',
      headers,
    });
    if (response.status < 200 || response.status >= 300) {
      const responseText = bytesToString(new Uint8Array(response.data));
      let errorData: unknown;
      try {
        errorData = JSON.parse(responseText);
      } catch {
        errorData = responseText;
      }
      this.checkResponseStatus({ ...response, data: errorData });
    }
    return new Uint8Array(response.data);
  }

  protected async publicExecute<T extends MobileServerPublicExecuteRequestType>(
    body: { type: T } & MobileServerPublicExecuteRequestByType[T],
  ): Promise<MobileServerPublicExecuteSuccessResponse<T>> {
    const response = await this.axiosInstance.post<MobileServerExecuteResult>(
      `${this.opts.url}/public_execute`,
      body,
    );

    this.checkResponseStatus(response);
    this.checkServerStatus(response);

    // checkServerStatus catches the failure result and throws the error, so the cast to the success response is acceptable here
    return response.data as MobileServerPublicExecuteSuccessResponse<T>;
  }

  /**
   * Sends an authenticated read through the signed query route.
   * @param body - Canonical inner payload with its sender, plus its signature and nonce unless it uses the
   * Login Session.
   * @returns The successful query envelope and its type-specific payload.
   * @throws {MobileServerFailureError} For a structured service failure, including non-2xx responses.
   */
  protected async query<T extends MobileServerSignedQueryRequestType>(
    body: MobileAuthenticatedRequest & { type: T },
  ): Promise<MobileServerSignedQuerySuccessResponse<T>> {
    const response = await this.postAuthenticated('/query', body, body);
    this.checkResponseStatus(response);
    this.checkServerStatus(response);
    return response.data as MobileServerSignedQuerySuccessResponse<T>;
  }

  // `T` is inferred from the body's `type` rather than declared by the caller, for the same reason
  // `publicQuery` spells its body out as an intersection: an indexed access is not an inference site.
  protected async execute<T extends MobileServerExecuteRequestType>(
    body: MobileAuthenticatedRequest & { type: T },
    fileBytes?: Uint8Array,
  ): Promise<MobileServerExecuteSuccessResponse<T>> {
    const multipart =
      fileBytes == null
        ? undefined
        : buildMobileFeedImageMultipart(JSON.stringify(body), fileBytes);
    if (multipart) {
      this.checkFeedImageRequestSize(multipart.body.byteLength);
    }
    const response = await this.postAuthenticated(
      '/execute',
      body,
      multipart?.body ?? body,
      multipart ? { 'Content-Type': multipart.contentType } : undefined,
    );

    this.checkResponseStatus(response);
    this.checkServerStatus(response);

    // checkServerStatus catches the failure result and throws the error, so the cast to the success response is acceptable here
    return response.data as MobileServerExecuteSuccessResponse<T>;
  }

  private async createFeedImageUpload(
    type:
      | 'create_feed_post_image_uploads'
      | 'create_feed_comment_image_uploads',
    params: MobileCreateFeedImageUploadParams,
  ): Promise<MobileSocialFeedUploadedImage> {
    const nonce = params.nonce ?? this.getDefaultNonce();
    // Match the signed body's field lengths so oversized requests fail before prompting the wallet.
    const sizePayload = {
      type,
      content_hash: zeroHash,
      signature: `0x${'00'.repeat(65)}`,
      sender: subaccountToHex(params),
      nonce: nonce.toString(),
    };
    const overhead = buildMobileFeedImageMultipart(
      JSON.stringify(sizePayload),
      new Uint8Array(),
    ).body.byteLength;
    this.checkFeedImageRequestSize(overhead + params.fileBytes.byteLength);
    const contentHash = keccak256(params.fileBytes);
    const request = await this.getSignedRequest(
      type,
      { ...params, nonce },
      {
        content_hash: contentHash,
      },
    );
    const data = await this.execute(request, params.fileBytes);
    return mapMobileSocialFeedUploadedImage(data.image);
  }

  /**
   * Posts a signed body as is. A body without a signature goes out with the stored access token instead.
   * When the service refuses the token, it is refreshed and the request is sent once more. The service checks
   * the token before running the operation, so the second send cannot apply a write twice.
   */
  private async postAuthenticated(
    path: '/query' | '/execute',
    body: MobileAuthenticatedRequest,
    data: unknown,
    headers?: Record<string, string>,
  ): Promise<AxiosResponse<unknown>> {
    const url = `${this.opts.url}${path}`;
    if (body.signature != null) {
      return this.axiosInstance.post<unknown>(
        url,
        data,
        headers ? { headers } : undefined,
      );
    }
    const send = (accessToken: string) =>
      this.axiosInstance.post<unknown>(url, data, {
        headers: { ...headers, Authorization: `Bearer ${accessToken}` },
      });
    const loginSession = this.loginSessionByRequest.get(body);
    if (!loginSession) {
      throw new Error(
        'Unsigned Mobile request without a Login Session. Build it with getSignedRequest.',
      );
    }
    const response = await send(loginSession.accessToken);
    const loginSessionOpts = this.opts.loginSession;
    if (
      !loginSessionOpts?.refreshSession ||
      !isMobileServerFailureResponse(response.data) ||
      !REFRESHABLE_ACCESS_TOKEN_ERROR_CODES.includes(response.data.error_code)
    ) {
      return response;
    }
    // Called on its object, so an app that implements the options as a class keeps `this`.
    await loginSessionOpts.refreshSession(this);
    const refreshed = loginSessionOpts.getSession();
    // Resend only with new tokens of the same session: a sign-in that replaced it may cover another subaccount.
    if (
      refreshed?.session.id !== loginSession.session.id ||
      refreshed.accessToken === loginSession.accessToken
    ) {
      return response;
    }
    return send(refreshed.accessToken);
  }

  private async postAuth<T extends MobileServerSuccessResponse>(
    path: 'nonce' | 'verify' | 'refresh' | 'logout',
    data: unknown,
  ): Promise<T> {
    const response = await this.axiosInstance.post<unknown>(
      `${this.opts.url}/auth/${path}`,
      data,
    );
    this.checkResponseStatus(response);
    this.checkServerStatus(response);
    // checkServerStatus throws on failure responses so the cast to the success response is acceptable here
    return response.data as T;
  }

  private checkFeedImageRequestSize(byteLength: number): void {
    if (byteLength > MOBILE_FEED_IMAGE_MAX_REQUEST_BYTES) {
      throw new RangeError(
        `Feed image upload request exceeds ${MOBILE_FEED_IMAGE_MAX_REQUEST_BYTES} bytes (2 MiB).`,
      );
    }
  }

  /**
   * Validates the HTTP status before interpreting the body. Unlike the engine, the mobile backend returns
   * failure envelopes with non-2xx statuses (e.g. 404 for `PROFILE_NOT_FOUND`), so a non-2xx response with a
   * failure envelope still throws the typed error; anything else is a transport-level error.
   */
  private checkResponseStatus(response: AxiosResponse<unknown>) {
    if (response.status >= 200 && response.status < 300) {
      return;
    }
    if (isMobileServerFailureResponse(response.data)) {
      throw new MobileServerFailureError(response.data, response.status);
    }
    throw new Error(
      `Unexpected response from mobile service: ${response.status} ${response.statusText}. Data: ${JSON.stringify(response.data)}`,
    );
  }

  private checkServerStatus(response: AxiosResponse<unknown>) {
    const { data } = response;

    if (isMobileServerFailureResponse(data)) {
      throw new MobileServerFailureError(data, response.status);
    }
    if (!isMobileServerSuccessResponse(data)) {
      throw new Error(
        `Unexpected response from mobile service: missing success envelope. Data: ${JSON.stringify(data)}`,
      );
    }
  }
}
