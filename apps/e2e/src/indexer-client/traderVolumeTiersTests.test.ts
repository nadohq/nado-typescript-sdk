import {
  INDEXER_TRADER_VOLUME_TIERS,
  type IndexerClient,
  type IndexerTraderVolumeTierInfo,
} from '@nadohq/indexer-client';
import { subaccountFromHex } from '@nadohq/shared';
import assert from 'node:assert/strict';
import { before, beforeEach, describe, test } from 'node:test';
import { Address } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import {
  assertBigNumberFinite,
  assertBigNumberNonNegative,
  assertBigNumberPositive,
  assertEnumMember,
  assertNonEmptyString,
  assertNonNegativeInteger,
  assertRecord,
} from '../utils/assertions';
import { debugPrint } from '../utils/debugPrint';
import { delay } from '../utils/delay';
import { createTestContext } from '../utils/runWithContext';
import { TEST_DELAYS, TEST_TIMEOUTS } from '../utils/testConstants';
import { RunContext } from '../utils/types';

function assertTraderVolumeTierShape(
  tierInfo: IndexerTraderVolumeTierInfo,
  label: string,
) {
  assertEnumMember(tierInfo.tier, INDEXER_TRADER_VOLUME_TIERS, `${label}.tier`);
  assertNonEmptyString(tierInfo.tierName, `${label}.tierName`);
  assertNonNegativeInteger(tierInfo.volumeRank, `${label}.volumeRank`);
  assertBigNumberNonNegative(tierInfo.makerVolume, `${label}.makerVolume`);
  assertBigNumberNonNegative(tierInfo.takerVolume, `${label}.takerVolume`);
  assertBigNumberPositive(tierInfo.totalVolume, `${label}.totalVolume`);
  // Catches volumes wrongly scaled down as x18 values
  assert.ok(
    tierInfo.totalVolume.gte(1),
    `${label}.totalVolume should be at least 1 USD`,
  );
}

void describe(
  '[indexer-client]: trader volume tiers',
  { timeout: TEST_TIMEOUTS.DEFAULT },
  () => {
    let client: IndexerClient;
    let nuanzeClient: RunContext['nuanze'];
    let walletAddress: Address;
    // A fresh wallet is guaranteed to be unranked. viem returns it checksummed (mixed case).
    const unrankedAddress = privateKeyToAccount(generatePrivateKey()).address;

    before(async () => {
      await delay(TEST_DELAYS.LONG);

      const ctx = createTestContext();
      client = ctx.indexer;
      nuanzeClient = ctx.nuanze;
      walletAddress = ctx.walletClientAddress as Address;
    });

    beforeEach(async () => {
      await delay(TEST_DELAYS.STANDARD);
    });

    void test('getTraderVolumeTiers keys every requested address in lowercase', async () => {
      const addresses = [walletAddress, unrankedAddress];

      const result = await client.getTraderVolumeTiers({ addresses });

      debugPrint('Trader volume tiers', result);
      assertBigNumberFinite(result.startTime, 'startTime');
      assertBigNumberFinite(result.endTime, 'endTime');
      assertNonNegativeInteger(result.walletCount, 'walletCount');
      assertRecord(result.tiers, 'tiers');
      assert.deepEqual(
        Object.keys(result.tiers).sort(),
        addresses.map((address) => address.toLowerCase()).sort(),
        'tiers should be keyed by every requested address, lowercased',
      );
      assert.equal(result.tiers[unrankedAddress.toLowerCase()], null);
    });

    void test('getTraderVolumeTiers maps a ranked wallet', async (context) => {
      // Tiers rank mainnet volume in every env, so source wallets from Nuanze, which only serves mainnet
      const { items } = await nuanzeClient.getSubaccountLeaderboard({
        timeframe: '7d',
        limit: 50,
      });
      const addresses = Array.from(
        new Set(
          items.map(
            (item) =>
              subaccountFromHex(item.subaccountHex).subaccountOwner as Address,
          ),
        ),
      );

      const result = await client.getTraderVolumeTiers({ addresses });

      debugPrint('Trader volume tiers (ranked)', result);
      const rankedTiers = Object.entries(result.tiers).filter(
        (entry): entry is [string, IndexerTraderVolumeTierInfo] =>
          entry[1] !== null,
      );
      if (rankedTiers.length === 0) {
        context.skip('No Nuanze leaderboard wallet has a weekly tier.');
        return;
      }
      for (const [address, tierInfo] of rankedTiers) {
        assertTraderVolumeTierShape(tierInfo, `tiers.${address}`);
        assert.ok(
          tierInfo.volumeRank <= result.walletCount,
          `tiers.${address}.volumeRank should be within walletCount`,
        );
      }
    });
  },
);
