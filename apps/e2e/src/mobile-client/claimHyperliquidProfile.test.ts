import { MOBILE_ERROR_CODES, MobileClient } from '@nadohq/mobile-client';
import { before, describe, test } from 'node:test';
import { createWalletClient, http } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { assertRejectsWithMobileErrorCode } from '../utils/assertRejectsWithMobileErrorCode';
import { createTestContext } from '../utils/runWithContext';
import { TEST_SUBACCOUNT_NAME, TEST_TIMEOUTS } from '../utils/testConstants';
import { RunContext } from '../utils/types';

void describe(
  '[mobile-client]: claim Hyperliquid profile',
  { timeout: TEST_TIMEOUTS.DEFAULT },
  () => {
    let ctx: RunContext;

    before(() => {
      ctx = createTestContext();
    });

    void test('rejects a claim for a wallet with no tracked profile', async () => {
      // A fresh wallet is never tracked, so the claim cannot succeed whatever the test network holds.
      const account = privateKeyToAccount(generatePrivateKey());
      const mobile = new MobileClient({
        url: ctx.endpoints.mobile,
        walletClient: createWalletClient({
          account,
          chain: ctx.walletClient.chain,
          transport: http(),
        }),
      });

      await assertRejectsWithMobileErrorCode(
        () =>
          mobile.claimHyperliquidProfile({
            subaccountOwner: account.address,
            subaccountName: TEST_SUBACCOUNT_NAME,
            chainId: ctx.chainId,
            verifyingAddr: ctx.endpointAddr,
          }),
        MOBILE_ERROR_CODES.TRACKED_PROFILE_NOT_FOUND,
        'execute_claim_hyperliquid_profile',
      );
    });
  },
);
