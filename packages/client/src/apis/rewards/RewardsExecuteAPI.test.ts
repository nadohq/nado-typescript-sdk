import { describe, expect, it } from '@jest/globals';
import { AIRDROP_ABI, ContractInstance, toBigNumber } from '@nadohq/shared';
import { Address } from 'viem';
import { NadoClientContext } from '../../context';
import { RewardsExecuteAPI } from './RewardsExecuteAPI';

const WALLET = '0x00000000000000000000000000000000000000aa';
const AIRDROP_A = '0x00000000000000000000000000000000000000a1';
const AIRDROP_B = '0x00000000000000000000000000000000000000b2';
const PROOF_A = ['0x' + 'a'.repeat(64)] as const;
const PROOF_B = ['0x' + 'b'.repeat(64)] as const;

interface FakeClaim {
  airdropAddress: string;
  week: number;
  totalAmount: number;
  proof: readonly string[];
}

/**
 * Builds a rewards API backed by fake indexer data and fake airdrop contracts. `claimedByAddress`
 * is keyed by lowercase airdrop address and holds what `getClaimed` reports for the wallet.
 */
function setup(params: {
  claims: FakeClaim[];
  claimedByAddress: Record<string, bigint[]>;
}) {
  const claimCalls: Array<{ address: string; proofs: unknown }> = [];

  const events = params.claims.map((claim) => ({
    wallet: {
      claim: {
        status: 'claimable' as const,
        airdropAddress: claim.airdropAddress,
        week: claim.week,
        totalAmount: toBigNumber(claim.totalAmount),
        proof: claim.proof,
      },
    },
  }));

  const context = {
    walletClient: { account: { address: WALLET } },
    indexerClient: { getCashIncentives: () => Promise.resolve({ events }) },
  } as unknown as NadoClientContext;

  // Replace contract creation only, the claim logic under test stays untouched
  class TestRewardsExecuteAPI extends RewardsExecuteAPI {
    protected override getAirdropContract({
      airdropAddress,
    }: {
      airdropAddress: Address;
    }) {
      const address = airdropAddress.toLowerCase();
      return {
        read: {
          getClaimed: () =>
            Promise.resolve(params.claimedByAddress[address] ?? [0n]),
        },
        write: {
          claim: ([proofs]: [unknown]) => {
            claimCalls.push({ address, proofs });
            return Promise.resolve(`0xhash-${address}`);
          },
        },
      } as unknown as ContractInstance<typeof AIRDROP_ABI>;
    }
  }

  return { api: new TestRewardsExecuteAPI(context), claimCalls };
}

describe('[client]: RewardsExecuteAPI.claimCashIncentives', () => {
  it('claims from the next airdrop contract when the first is fully claimed', async () => {
    const { api, claimCalls } = setup({
      claims: [
        {
          airdropAddress: AIRDROP_A,
          week: 1,
          totalAmount: 100,
          proof: PROOF_A,
        },
        { airdropAddress: AIRDROP_B, week: 1, totalAmount: 50, proof: PROOF_B },
      ],
      claimedByAddress: {
        // Contract A already paid out its full entitlement, contract B has not paid anything
        [AIRDROP_A]: [0n, 100n],
        [AIRDROP_B]: [0n, 0n],
      },
    });

    await expect(api.claimCashIncentives()).resolves.toBe(
      `0xhash-${AIRDROP_B}`,
    );
    expect(claimCalls).toHaveLength(1);
    expect(claimCalls[0].address).toBe(AIRDROP_B);
  });

  it('only submits proofs that belong to the contract it claims from', async () => {
    const { api, claimCalls } = setup({
      claims: [
        {
          airdropAddress: AIRDROP_A,
          week: 1,
          totalAmount: 100,
          proof: PROOF_A,
        },
        { airdropAddress: AIRDROP_B, week: 1, totalAmount: 50, proof: PROOF_B },
      ],
      claimedByAddress: {
        [AIRDROP_A]: [0n, 0n],
        [AIRDROP_B]: [0n, 0n],
      },
    });

    await api.claimCashIncentives();

    // A proof from contract B would fail verification against contract A's merkle root
    expect(claimCalls).toEqual([
      {
        address: AIRDROP_A,
        proofs: [{ week: 1, totalAmount: expect.anything(), proof: PROOF_A }],
      },
    ]);
  });

  it('treats differently cased addresses as the same contract', async () => {
    const { api, claimCalls } = setup({
      claims: [
        {
          airdropAddress: AIRDROP_A,
          week: 1,
          totalAmount: 100,
          proof: PROOF_A,
        },
        {
          airdropAddress: AIRDROP_A.toUpperCase().replace('0X', '0x'),
          week: 2,
          totalAmount: 70,
          proof: PROOF_B,
        },
      ],
      claimedByAddress: { [AIRDROP_A]: [0n, 0n, 0n] },
    });

    await api.claimCashIncentives();

    // Both weeks are claimed in one transaction
    expect(claimCalls).toHaveLength(1);
    expect(claimCalls[0].proofs).toHaveLength(2);
  });

  it('throws listing every contract when nothing is ready to claim', async () => {
    const { api, claimCalls } = setup({
      claims: [
        {
          airdropAddress: AIRDROP_A,
          week: 1,
          totalAmount: 100,
          proof: PROOF_A,
        },
        // Week 3 is not registered yet, the contract only reports 1 week
        { airdropAddress: AIRDROP_B, week: 3, totalAmount: 50, proof: PROOF_B },
      ],
      claimedByAddress: {
        [AIRDROP_A]: [0n, 100n],
        [AIRDROP_B]: [0n, 0n],
      },
    });

    await expect(api.claimCashIncentives()).rejects.toThrow(
      `${AIRDROP_A} (it reports 1 week(s)), ${AIRDROP_B} (it reports 1 week(s))`,
    );
    expect(claimCalls).toHaveLength(0);
  });
});
