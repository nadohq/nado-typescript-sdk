import {
  buildMobileSiweMessage,
  MOBILE_ERROR_CODES,
  MobileAuthOrigin,
  MobileClient,
  MobileLoginSession,
  MobileLoginSessionStore,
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
// hold sessions for it. Every session a test opens is revoked with `logout` after the test. Writes are limited
// to setting the bio to its current value.
void describe(
  '[mobile-client]: login sessions',
  { timeout: TEST_TIMEOUTS.LONG },
  () => {
    let ctx: RunContext;
    let openClients: MobileClient[] = [];

    before(async () => {
      await delay(TEST_DELAYS.LONG);
      ctx = createTestContext();
    });

    afterEach(async () => {
      const clients = openClients;
      openClients = [];
      for (const client of clients) {
        await client.logout();
      }
    });

    const createWalletSessionClient = (
      store: MobileLoginSessionStore,
    ): MobileClient => {
      const client = new MobileClient({
        url: ctx.endpoints.mobile,
        walletClient: ctx.walletClient,
        loginSessionStore: store,
      });
      openClients.push(client);
      return client;
    };

    // No wallet client: a request that fell back to EIP-712 signing would throw WalletNotProvidedError.
    const createStoreOnlyClient = (store: MobileLoginSessionStore) =>
      new MobileClient({ url: ctx.endpoints.mobile, loginSessionStore: store });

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

    void test('signs in with a wallet session and stores it', async () => {
      const store = createMemoryLoginSessionStore();
      const client = createWalletSessionClient(store);
      const session = await client.login({ ...ORIGIN, scope: 'wallet' });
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
      assert.deepEqual(await store.get(), session);
    });

    void test('signs in with an owner-signed subaccount session', async () => {
      const store = createMemoryLoginSessionStore();
      const client = createWalletSessionClient(store);
      const session = await client.login({
        ...ORIGIN,
        scope: 'subaccount',
        subaccountOwner: ctx.walletClient.account.address,
        subaccountName: TEST_SUBACCOUNT_NAME,
      });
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
      assert.deepEqual(await store.get(), session);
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

      const store = createMemoryLoginSessionStore();
      await createWalletSessionClient(store).login({
        ...ORIGIN,
        scope: 'wallet',
      });
      const sessionOnly = createStoreOnlyClient(store);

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
      const store = createMemoryLoginSessionStore();
      const client = createWalletSessionClient(store);
      const original = await client.login({
        ...ORIGIN,
        scope: 'subaccount',
        subaccountOwner: ctx.walletClient.account.address,
        subaccountName: TEST_SUBACCOUNT_NAME,
      });
      const sessionOnly = createStoreOnlyClient(store);
      const params = getMobileSignedParams(ctx);

      const page = await sessionOnly.getTipsHistory({ ...params, limit: 1 });
      assert.ok(Array.isArray(page.tips));

      const { bio } = await getTestSubaccountProfile(ctx);
      assertNullableString(bio, 'bio');
      await sessionOnly.setBio({ ...params, bio: bio ?? '' });

      const refreshed = await client.refreshAuth();
      assert.notEqual(refreshed.refreshToken, original.refreshToken);
      assert.equal(refreshed.session.id, original.session.id);
      assert.equal(refreshed.session.scope, 'subaccount');
      const refreshedPage = await sessionOnly.getTipsHistory({
        ...params,
        limit: 1,
      });
      assert.ok(Array.isArray(refreshedPage.tips));

      await client.logout();
      assert.equal(await store.get(), undefined);
      await assertRejectsWithMobileErrorCode(
        () =>
          createStoreOnlyClient(
            createMemoryLoginSessionStore(refreshed),
          ).refreshAuth(),
        MOBILE_ERROR_CODES.AUTH_SESSION_REVOKED,
      );
    });

    void test('signs requests for a subaccount the subaccount session does not cover', async () => {
      const store = createMemoryLoginSessionStore();
      const client = createWalletSessionClient(store);
      await client.login({
        ...ORIGIN,
        scope: 'subaccount',
        subaccountOwner: ctx.walletClient.account.address,
        subaccountName: TEST_SUBACCOUNT_NAME,
      });
      const secondaryParams = {
        ...getMobileSignedParams(ctx),
        subaccountName: TEST_SECONDARY_SUBACCOUNT_NAME,
        limit: 1,
      };

      await assert.rejects(
        () => createStoreOnlyClient(store).getTipsHistory(secondaryParams),
        WalletNotProvidedError,
      );
      const page = await client.getTipsHistory(secondaryParams);
      assert.ok(Array.isArray(page.tips));
    });

    void test('rotates both tokens on refresh', async () => {
      const store = createMemoryLoginSessionStore();
      const client = createWalletSessionClient(store);
      const original = await client.login({ ...ORIGIN, scope: 'wallet' });

      const refreshed = await client.refreshAuth();
      debugPrint('Refreshed Login Session', refreshed);
      assert.notEqual(refreshed.accessToken, original.accessToken);
      assert.notEqual(refreshed.refreshToken, original.refreshToken);
      assert.equal(refreshed.session.id, original.session.id);
      assert.ok(
        refreshed.session.lastRefreshedAtMs >=
          original.session.lastRefreshedAtMs,
      );
      assert.deepEqual(await store.get(), refreshed);

      const page = await createStoreOnlyClient(store).getTipsHistory({
        ...getMobileSignedParams(ctx),
        limit: 1,
      });
      assert.ok(Array.isArray(page.tips));
    });

    void test('revokes the session on logout', async () => {
      const store = createMemoryLoginSessionStore();
      const client = createWalletSessionClient(store);
      const revoked = await client.login({ ...ORIGIN, scope: 'wallet' });

      await client.logout();
      assert.equal(await store.get(), undefined);

      const staleStore = createMemoryLoginSessionStore(revoked);
      await assertRejectsWithMobileErrorCode(
        () => createStoreOnlyClient(staleStore).refreshAuth(),
        MOBILE_ERROR_CODES.AUTH_SESSION_REVOKED,
      );
      assert.equal(await staleStore.get(), undefined);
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
      const store = createMemoryLoginSessionStore();
      const client = createWalletSessionClient(store);
      const message = `${await buildTestWalletSiweMessage(ctx)}\n`;
      const signature = await ctx.walletClient.signMessage({ message });

      await assertRejectsWithMobileErrorCode(
        () => client.verifyAuth({ message, signature }),
        MOBILE_ERROR_CODES.AUTH_INVALID_REQUEST,
      );
      assert.equal(await store.get(), undefined);
    });

    void test('rejects a SIWE message signed by another key', async () => {
      const store = createMemoryLoginSessionStore();
      const client = createWalletSessionClient(store);
      const message = await buildTestWalletSiweMessage(ctx);
      const signature = await privateKeyToAccount(
        generatePrivateKey(),
      ).signMessage({ message });

      await assertRejectsWithMobileErrorCode(
        () => client.verifyAuth({ message, signature }),
        MOBILE_ERROR_CODES.AUTH_UNAUTHORIZED,
      );
      assert.equal(await store.get(), undefined);
    });
  },
);

function createMemoryLoginSessionStore(
  initial?: MobileLoginSession,
): MobileLoginSessionStore {
  let session = initial;
  return {
    get: () => session,
    set: (next) => {
      session = next;
    },
  };
}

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
