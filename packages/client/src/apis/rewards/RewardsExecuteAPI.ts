import {
  AirdropClaimProof,
  claimAirdropRewards,
  isWriteableContract,
  toBigNumber,
  WalletNotProvidedError,
} from '@nadohq/shared';
import { Address, Hash } from 'viem';
import { BaseRewardsAPI } from './BaseRewardsAPI';

export class RewardsExecuteAPI extends BaseRewardsAPI {
  /**
   * Claims the currently claimable cash incentives rewards for the connected wallet in a single
   * transaction, fetching the merkle proofs from the indexer itself.
   *
   * The Airdrop contract verifies proofs against `msg.sender`, so this can only ever claim for the
   * connected wallet. Rewards that were already settled onchain are dropped before submitting,
   * since the indexer keeps reporting them as claimable, as are rewards whose week the contract
   * does not know about yet.
   *
   * A claim transaction targets a single Airdrop contract. Rewards are grouped by the contract
   * that holds them, and the first contract (in indexer order) with something ready to claim is
   * used. Rewards held by other contracts are left for a later call.
   *
   * @returns Hash of the submitted claim transaction.
   * @throws `WalletNotProvidedError` when no wallet client is available to sign with.
   * @throws When the indexer reports nothing claimable, or when no claimable reward is ready to
   * claim onchain because each has either already been claimed or is not yet registered on its
   * airdrop contract.
   */
  async claimCashIncentives(): Promise<Hash> {
    const walletAddress = this.getWalletClientAddress();
    const { events } = await this.context.indexerClient.getCashIncentives({
      address: walletAddress,
    });

    const claimableRewards = events
      .map((event) => event.wallet.claim)
      .filter((claim) => claim.status === 'claimable');

    // A claim transaction can only target one airdrop contract, so group rewards by the contract
    // that holds them. Addresses are compared case-insensitively, as the indexer may not checksum
    const rewardsByAirdrop = new Map<
      string,
      { airdropAddress: Address; rewards: typeof claimableRewards }
    >();
    for (const reward of claimableRewards) {
      const key = reward.airdropAddress.toLowerCase();
      const group = rewardsByAirdrop.get(key);
      if (group) {
        group.rewards.push(reward);
      } else {
        rewardsByAirdrop.set(key, {
          airdropAddress: reward.airdropAddress,
          rewards: [reward],
        });
      }
    }

    if (rewardsByAirdrop.size === 0) {
      throw new Error(
        'No claimable cash incentives rewards found for this wallet.',
      );
    }

    const notReadyDetails: string[] = [];
    for (const { airdropAddress, rewards } of rewardsByAirdrop.values()) {
      const airdropContract = this.getAirdropContract({ airdropAddress });
      if (!isWriteableContract(airdropContract)) {
        throw new WalletNotProvidedError();
      }

      // Indexed by week, 1-based, with an unused slot 0, so the last valid week is `length - 1`
      const claimed = await airdropContract.read.getClaimed([walletAddress]);

      const unclaimedProofs: AirdropClaimProof[] = [];
      for (const { week, totalAmount, proof } of rewards) {
        // A reward can be published by the indexer before its merkle root is registered onchain, so
        // skip those weeks rather than failing and blocking the weeks that are ready to claim
        if (week < 1 || week >= claimed.length) {
          continue;
        }
        // Claimed amounts are cumulative, so anything below the entitlement is still claimable
        if (toBigNumber(claimed[week]).lt(toBigNumber(totalAmount))) {
          unclaimedProofs.push({ week, totalAmount, proof });
        }
      }

      if (unclaimedProofs.length > 0) {
        return claimAirdropRewards({
          airdropContract,
          claimProofs: unclaimedProofs,
        });
      }

      notReadyDetails.push(
        `${airdropAddress} (it reports ${claimed.length - 1} week(s))`,
      );
    }

    throw new Error(
      `No cash incentives rewards are ready to claim from the airdrop contract at ${notReadyDetails.join(', ')}. Each claimable reward has either already been claimed onchain, or is not yet registered on the contract.`,
    );
  }
}
