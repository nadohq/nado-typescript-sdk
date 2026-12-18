import {
  buildMobileSiweMessage,
  MOBILE_ERROR_CODES,
  MobileAuthOrigin,
  MobileClient,
  MobileLoginParams,
  MobileLoginSession,
  MobileLoginSessionOpts,
  MobilePublicProfile,
} from '@nadohq/mobile-client';
import { subaccountToHex, WalletNotProvidedError } from '@nadohq/shared';
import assert from 'node:assert/strict';
import { afterEach, before, describe, test } from 'node:test';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { assertRejectsWithMobileErrorCode } from '../utils/assertRejectsWithMobileErrorCode';
import {
  assertDefined,
  assertNonEmptyString,
  assertNonNegativeInteger,
  assertNullableString,
} from '../utils/assertions';
import { debugPrint } from '../utils/debugPrint';
import { delay } from '../utils/delay';
import { getMobileSignedParams } from '../utils/getMobileSignedParams';
import { createTestContext } from '../utils/runWithContext';
import {
  TEST_DELAYS,
  TEST_ISOLATED_SUBACCOUNT_NAME,
  TEST_SECONDARY_SUBACCOUNT_NAME,
  TEST_SUBACCOUNT_NAME,
  TEST_TIMEOUTS,
} from '../utils/testConstants';
import { RunContext } from '../utils/types';

// Native callers send no Origin header, so any allowlisted (domain, uri) pair is accepted.
const ORIGIN: MobileAuthOrigin = {
  domain: 'purps.app',
  uri: 'https://purps.app',
};

// The shared test wallet is capped at 25 Login Sessions, with the oldest evicted, and other environments may
// hold sessions for it. Every session a test opens and does not revoke itself is revoked with `logout` after the
// test. Writes are limited to setting the bio to its current value.

/** The app side of a Login Session: holds it and refreshes it through the client, as an app would. */
interface AppLoginSession extends MobileLoginSessionOpts {
  value: MobileLoginSession | undefined;
}
void describe(
  '[mobile-client]: login sessions',
  { timeout: TEST_TIMEOUTS.LONG },
  () => {
    let ctx: RunContext;
    let ownerClient: MobileClient;
    let openSessions: AppLoginSession[] = [];

    before(async () => {
      await delay(TEST_DELAYS.LONG);
      ctx = createTestContext();
      ownerClient = new MobileClient({
        url: ctx.endpoints.mobile,
        walletClient: ctx.walletClient,
      });
    });

    afterEach(async () => {
      const sessions = openSessions;
      openSessions = [];
      for (const { value } of sessions) {
        if (value) {
          await ownerClient.logout(value.refreshToken);
        }
      }
    });

    const createAppLoginSession = (
      initial: MobileLoginSession | undefined,
    ): AppLoginSession => {
      const appSession: AppLoginSession = {
        value: initial,
        getSession: () => appSession.value,
        refreshSession: async (mobileClient) => {
          if (appSession.value) {
            appSession.value = await mobileClient.refreshAuth(
              appSession.value.refreshToken,
            );
          }
        },
      };
      return appSession;
    };

    const signIn = async (params: MobileLoginParams) => {
      const appSession = createAppLoginSession(await ownerClient.login(params));
      openSessions.push(appSession);
      return appSession;
    };

    // No wallet client: a request that fell back to EIP-712 signing would throw WalletNotProvidedError.
    const createSessionOnlyClient = (loginSession: MobileLoginSessionOpts) =>
      new MobileClient({ url: ctx.endpoints.mobile, loginSession });

    const subaccountScope = (subaccountName: string) =>
      ({
        ...ORIGIN,
        scope: 'subaccount',
        signer: 'owner',
        subaccountOwner: ctx.walletClient.account.address,
        subaccountName,
      }) as const;

    const getTestSender = (subaccountName: string) =>
      subaccountToHex({
        subaccountOwner: ctx.walletClient.account.address,
        subaccountName,
      });

    void test('issues a nonce for a wallet target', async () => {
      const wallet = ctx.walletClient.account.address;
      const nonce = await ctx.mobile.getAuthNonce({ ...ORIGIN, wallet });
      debugPrint('Wallet nonce', nonce);

      assertNonEmptyString(nonce.nonce, 'nonce.nonce');
      assert.equal(nonce.chainId, ctx.chainId);
      assert.equal(nonce.resource, `urn:nado:wallet:${wallet.toLowerCase()}`);
      assertNonNegativeInteger(nonce.issuedAtMs, 'nonce.issuedAtMs');
      assert.ok(nonce.expiresAtMs > nonce.issuedAtMs);
      assert.ok(Date.parse(nonce.expiresAt) > Date.parse(nonce.issuedAt));
    });

    void test('issues a nonce for a subaccount target', async () => {
      const sender = getTestSender(TEST_SUBACCOUNT_NAME);
      const nonce = await ctx.mobile.getAuthNonce({ ...ORIGIN, sender });
      debugPrint('Subaccount nonce', nonce);

      assertNonEmptyString(nonce.nonce, 'nonce.nonce');
      assert.equal(nonce.chainId, ctx.chainId);
      assert.equal(
        nonce.resource,
        `urn:nado:subaccount:${sender.toLowerCase()}`,
      );
      assert.ok(nonce.expiresAtMs > nonce.issuedAtMs);
      assert.ok(Date.parse(nonce.expiresAt) > Date.parse(nonce.issuedAt));
    });

    void test('signs in with a wallet session', async () => {
      const session = (await signIn({ ...ORIGIN, scope: 'wallet' })).value;
      assertDefined(session, 'session');
      debugPrint('Wallet Login Session', session);

      const wallet = ctx.walletClient.account.address.toLowerCase();
      assertNonEmptyString(session.accessToken, 'accessToken');
      assertNonEmptyString(session.refreshToken, 'refreshToken');
      assert.ok(
        session.refreshTokenExpiresAtMs > session.accessTokenExpiresAtMs,
      );
      assertNonEmptyString(session.session.id, 'session.id');
      assert.equal(session.session.scope, 'wallet');
      assert.equal(session.session.signerKind, 'owner');
      assert.equal(session.session.wallet, wallet);
      assert.equal(session.session.signer, wallet);
      assert.equal(session.session.subaccount, null);
      assert.equal(session.session.chainId, ctx.chainId);
    });

    void test('signs in with an owner-signed subaccount session', async () => {
      const session = (await signIn(subaccountScope(TEST_SUBACCOUNT_NAME)))
        .value;
      assertDefined(session, 'session');
      debugPrint('Subaccount Login Session', session);

      const wallet = ctx.walletClient.account.address.toLowerCase();
      assert.equal(session.session.scope, 'subaccount');
      assert.equal(session.session.signerKind, 'owner');
      assert.equal(session.session.wallet, wallet);
      assert.equal(session.session.signer, wallet);
      assert.equal(
        session.session.subaccount,
        getTestSender(TEST_SUBACCOUNT_NAME).toLowerCase(),
      );
    });

    void test('signs queries and executes with the stored session instead of a wallet', async () => {
      const params = getMobileSignedParams(ctx);
      await assert.rejects(
        () =>
          new MobileClient({ url: ctx.endpoints.mobile }).getTipsHistory({
            ...params,
            limit: 1,
          }),
        WalletNotProvidedError,
      );

      const sessionOnly = createSessionOnlyClient(
        await signIn({ ...ORIGIN, scope: 'wallet' }),
      );

      const page = await sessionOnly.getTipsHistory({
        ...params,
        direction: 'all',
        subaccount: null,
        limit: 1,
      });
      assert.ok(Array.isArray(page.tips));
      assert.ok(page.tips.length <= 1);

      const { bio } = await getTestSubaccountProfile(ctx);
      assertNullableString(bio, 'bio');
      await sessionOnly.setBio({ ...params, bio: bio ?? '' });
      await delay(TEST_DELAYS.STANDARD);
      assert.equal((await getTestSubaccountProfile(ctx)).bio, bio);
    });

    void test('reads, writes, refreshes and logs out with an owner-signed subaccount session', async () => {
      const appSession = await signIn(subaccountScope(TEST_SUBACCOUNT_NAME));
      const original = appSession.value;
      assertDefined(original, 'session');
      const sessionOnly = createSessionOnlyClient(appSession);
      const params = getMobileSignedParams(ctx);

      const page = await sessionOnly.getTipsHistory({ ...params, limit: 1 });
      assert.ok(Array.isArray(page.tips));

      const { bio } = await getTestSubaccountProfile(ctx);
      assertNullableString(bio, 'bio');
      await sessionOnly.setBio({ ...params, bio: bio ?? '' });

      const refreshed = await ownerClient.refreshAuth(original.refreshToken);
      appSession.value = refreshed;
      assert.notEqual(refreshed.refreshToken, original.refreshToken);
      assert.equal(refreshed.session.id, original.session.id);
      assert.equal(refreshed.session.scope, 'subaccount');
      const refreshedPage = await sessionOnly.getTipsHistory({
        ...params,
        limit: 1,
      });
      assert.ok(Array.isArray(refreshedPage.tips));

      await ownerClient.logout(refreshed.refreshToken);
      appSession.value = undefined;
      await assertRejectsWithMobileErrorCode(
        () => ownerClient.refreshAuth(refreshed.refreshToken),
        MOBILE_ERROR_CODES.AUTH_SESSION_REVOKED,
      );
    });

    void test('refreshes through the app and resends when the service refuses the access token', async () => {
      const appSession = await signIn(subaccountScope(TEST_SUBACCOUNT_NAME));
      const original = appSession.value;
      assertDefined(original, 'session');
      appSession.value = { ...original, accessToken: 'refused' };

      const page = await createSessionOnlyClient(appSession).getTipsHistory({
        ...getMobileSignedParams(ctx),
        limit: 1,
      });
      assert.ok(Array.isArray(page.tips));
      assert.notEqual(appSession.value.refreshToken, original.refreshToken);
      assert.equal(appSession.value.session.id, original.session.id);
    });

    void test('signs requests for a subaccount the subaccount session does not cover', async () => {
      const appSession = await signIn(subaccountScope(TEST_SUBACCOUNT_NAME));
      const secondaryParams = {
        ...getMobileSignedParams(ctx),
        subaccountName: TEST_SECONDARY_SUBACCOUNT_NAME,
        limit: 1,
      };

      await assert.rejects(
        () =>
          createSessionOnlyClient(appSession).getTipsHistory(secondaryParams),
        WalletNotProvidedError,
      );
      const page = await new MobileClient({
        url: ctx.endpoints.mobile,
        walletClient: ctx.walletClient,
        loginSession: appSession,
      }).getTipsHistory(secondaryParams);
      assert.ok(Array.isArray(page.tips));
    });

    void test('rotates both tokens on refresh', async () => {
      const appSession = await signIn({ ...ORIGIN, scope: 'wallet' });
      const original = appSession.value;
      assertDefined(original, 'session');

      const refreshed = await ownerClient.refreshAuth(original.refreshToken);
      appSession.value = refreshed;
      debugPrint('Refreshed Login Session', refreshed);
      assert.notEqual(refreshed.accessToken, original.accessToken);
      assert.notEqual(refreshed.refreshToken, original.refreshToken);
      assert.equal(refreshed.session.id, original.session.id);
      assert.ok(
        refreshed.session.lastRefreshedAtMs >=
          original.session.lastRefreshedAtMs,
      );

      const page = await createSessionOnlyClient(appSession).getTipsHistory({
        ...getMobileSignedParams(ctx),
        limit: 1,
      });
      assert.ok(Array.isArray(page.tips));
    });

    void test('revokes the session on logout', async () => {
      const revoked = await ownerClient.login({ ...ORIGIN, scope: 'wallet' });

      await ownerClient.logout(revoked.refreshToken);

      await assertRejectsWithMobileErrorCode(
        () => ownerClient.refreshAuth(revoked.refreshToken),
        MOBILE_ERROR_CODES.AUTH_SESSION_REVOKED,
      );
    });

    void test('rejects a nonce for a domain that is not allowlisted', async () => {
      await assertRejectsWithMobileErrorCode(
        () =>
          ctx.mobile.getAuthNonce({
            domain: 'evil.example',
            uri: 'https://evil.example',
            wallet: ctx.walletClient.account.address,
          }),
        MOBILE_ERROR_CODES.AUTH_DOMAIN_NOT_ALLOWED,
      );
    });

    void test('rejects a nonce for an isolated subaccount', async () => {
      await assertRejectsWithMobileErrorCode(
        () =>
          ctx.mobile.getAuthNonce({
            ...ORIGIN,
            sender: getTestSender(TEST_ISOLATED_SUBACCOUNT_NAME),
          }),
        MOBILE_ERROR_CODES.AUTH_INVALID_REQUEST,
      );
    });

    void test('rejects a SIWE message that differs from the canonical form', async () => {
      const message = `${await buildTestWalletSiweMessage(ctx)}\n`;
      const signature = await ctx.walletClient.signMessage({ message });

      await assertRejectsWithMobileErrorCode(
        () => ownerClient.verifyAuth({ message, signature }),
        MOBILE_ERROR_CODES.AUTH_INVALID_REQUEST,
      );
    });

    void test('rejects a SIWE message signed by another key', async () => {
      const message = await buildTestWalletSiweMessage(ctx);
      const signature = await privateKeyToAccount(
        generatePrivateKey(),
      ).signMessage({ message });

      await assertRejectsWithMobileErrorCode(
        () => ownerClient.verifyAuth({ message, signature }),
        MOBILE_ERROR_CODES.AUTH_UNAUTHORIZED,
      );
    });
  },
);

async function buildTestWalletSiweMessage(ctx: RunContext): Promise<string> {
  const wallet = ctx.walletClient.account.address;
  const nonce = await ctx.mobile.getAuthNonce({ ...ORIGIN, wallet });
  return buildMobileSiweMessage({
    ...ORIGIN,
    wallet,
    address: wallet,
    chainId: nonce.chainId,
    nonce: nonce.nonce,
    issuedAt: nonce.issuedAt,
    expirationTime: nonce.expiresAt,
  });
}

async function getTestSubaccountProfile(
  ctx: RunContext,
): Promise<MobilePublicProfile> {
  const [profile] = await ctx.mobile.getProfiles({
    subaccounts: [
      {
        subaccountOwner: ctx.walletClientAddress,
        subaccountName: TEST_SUBACCOUNT_NAME,
      },
    ],
  });
  assertDefined(profile, 'profile');
  return profile;
}
