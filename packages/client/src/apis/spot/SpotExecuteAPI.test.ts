import { afterEach, describe, expect, it, jest } from '@jest/globals';
import {
  INDEXER_ERROR_CODES,
  IndexerServerFailureError,
} from '@nadohq/indexer-client';
import {
  MOBILE_ERROR_CODES,
  MobileServerFailureError,
  MobileSubmitTipResult,
} from '@nadohq/mobile-client';
import {
  CHAIN_ENV_TO_CHAIN,
  subaccountToHex,
  WalletNotProvidedError,
} from '@nadohq/shared';
import {
  createPublicClient,
  createWalletClient,
  http,
  zeroAddress,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { createNadoClient } from '../../createNadoClient';
import { SendTipParams } from './types';

const account = privateKeyToAccount(`0x${'11'.repeat(32)}`);
const chain = CHAIN_ENV_TO_CHAIN.inkMainnet;
const recipientDda = '0x3333333333333333333333333333333333333333';

function createFixture() {
  const client = createNadoClient(
    { chainEnv: 'inkMainnet' },
    {
      walletClient: createWalletClient({ account, chain, transport: http() }),
      publicClient: createPublicClient({
        transport: http(chain.rpcUrls.default.http[0]),
      }),
    },
  );
  const params: SendTipParams = {
    subaccountName: 'default',
    recipientSubaccount: {
      subaccountOwner: '0x2222222222222222222222222222222222222222',
      subaccountName: 'default',
    },
    amount: '5000000',
    backgroundId: 'tip-plain',
    visibility: 'private',
    maxFeeX18: '0',
  };
  const payload: Awaited<
    ReturnType<
      typeof client.context.engineClient.payloadBuilder.buildWithdrawCollateralV2Payload
    >
  > = {
    tx: {
      sender: subaccountToHex({
        subaccountOwner: account.address,
        subaccountName: 'default',
      }),
      productId: 0,
      amount: '5000000',
      nonce: '12',
      sendTo: recipientDda,
      appendix: '0',
    },
    signature: `0x${'22'.repeat(65)}`,
    spot_leverage: false,
    max_fee_x18: '0',
  };
  const receipt: MobileSubmitTipResult = {
    tipId: '00000000-0000-4000-8000-000000000001',
    tipStatus: 'sending',
    version: '1',
    submittedAtMs: 1,
    gateway: { status: 'accepted', errorCode: null, errorName: null },
    processingReason: null,
  };
  const dda = jest
    .spyOn(client.context.indexerClient, 'getSubaccountDDA')
    .mockResolvedValue({ address: recipientDda });
  const build = jest
    .spyOn(
      client.context.engineClient.payloadBuilder,
      'buildWithdrawCollateralV2Payload',
    )
    .mockResolvedValue(payload);
  const submit = jest
    .spyOn(client.context.mobileClient, 'submitTip')
    .mockResolvedValue(receipt);
  return { client, params, payload, receipt, dda, build, submit };
}

function submissionError(errorCode: number, httpStatus = 400) {
  return new MobileServerFailureError(
    {
      status: 'failure',
      error: 'Mobile submission failed',
      error_code: errorCode,
      request_type: 'execute_submit_tip',
    },
    httpStatus,
  );
}

describe('SpotExecuteAPI.sendTip', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each(['0', '20000000000000000'])(
    'preserves the native amount and confirmed x18 fee cap %s',
    async (confirmedFeeX18) => {
      const { client, params, payload, receipt, build, submit } =
        createFixture();
      Object.freeze(receipt);
      const result = await client.spot.sendTip({
        ...params,
        maxFeeX18: confirmedFeeX18,
      });
      expect(result).toBe(receipt);
      expect(build.mock.calls[0]?.[0]).toMatchObject({
        subaccountOwner: account.address,
        subaccountName: 'default',
        productId: 0,
        amount: params.amount,
        sendTo: recipientDda,
        appendix: 0,
        spotLeverage: false,
        maxFeeX18: confirmedFeeX18,
        chainId: chain.id,
        verifyingAddr: client.context.contractAddresses.endpoint,
      });
      expect(submit.mock.calls[0]?.[0].withdrawal).toBe(payload.tx);
      expect(submit.mock.calls[0]?.[0].withdrawalSignature).toBe(
        payload.signature,
      );
      expect(submit.mock.calls[0]?.[0].maxFeeX18).toBe(confirmedFeeX18);
    },
  );

  it('signs the inner withdrawal with the owner wallet even when a linked signer is configured', async () => {
    const { client, params, payload, build, submit } = createFixture();
    build.mockRestore();
    jest
      .spyOn(
        client.context.engineClient.payloadBuilder.engineClient,
        'getTxNonce',
      )
      .mockResolvedValue(payload.tx.nonce);
    const ownerWallet = client.context.walletClient;
    if (!ownerWallet) throw new Error('Expected owner wallet fixture');
    const ownerSign = jest.spyOn(ownerWallet, 'signTypedData');
    const linkedWallet = createWalletClient({
      account: privateKeyToAccount(`0x${'22'.repeat(32)}`),
      chain,
      transport: http(),
    });
    const linkedSign = jest.spyOn(linkedWallet, 'signTypedData');
    client.setLinkedSigner(linkedWallet);

    await client.spot.sendTip(params);

    expect(ownerSign).toHaveBeenCalledTimes(1);
    expect(linkedSign).not.toHaveBeenCalled();
    expect(submit.mock.calls[0]?.[0].withdrawal).toEqual(payload.tx);
  });

  it.each([
    {
      name: 'Mobile validation failure',
      error: submissionError(MOBILE_ERROR_CODES.INVALID_TIP_REQUEST),
    },
    {
      name: 'Mobile service failure',
      error: submissionError(MOBILE_ERROR_CODES.SERVICE_UNAVAILABLE, 503),
    },
    { name: 'transport failure', error: new Error('Response lost') },
  ])(
    'propagates $name without another owner signature or submission',
    async ({ error }) => {
      const { client, params, dda, build, submit } = createFixture();
      submit.mockRejectedValue(error);
      await expect(client.spot.sendTip(params)).rejects.toBe(error);
      expect(dda).toHaveBeenCalledTimes(1);
      expect(build).toHaveBeenCalledTimes(1);
      expect(submit).toHaveBeenCalledTimes(1);
    },
  );

  it('propagates a rejected owner-signing prompt without submitting', async () => {
    const { client, params, build, submit } = createFixture();
    const rejection = { code: 4001 };
    build.mockRejectedValue(rejection);
    await expect(client.spot.sendTip(params)).rejects.toBe(rejection);
    expect(submit).not.toHaveBeenCalled();
  });

  it('preserves a DDA lookup failure without prompting the owner', async () => {
    const { client, params, dda, build, submit } = createFixture();
    const failure = new Error('Indexer unavailable');
    dda.mockRejectedValue(failure);
    await expect(client.spot.sendTip(params)).rejects.toBe(failure);
    expect(build).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
  });

  it('preserves an Indexer server failure before owner signing', async () => {
    const { client, params, dda, build, submit } = createFixture();
    const failure = new IndexerServerFailureError(
      {
        status: 'failure',
        error: 'Indexer unavailable',
        error_code: INDEXER_ERROR_CODES.SERVICE_UNAVAILABLE,
        request_type: 'direct_deposit_address',
      },
      503,
    );
    dda.mockRejectedValue(failure);
    await expect(client.spot.sendTip(params)).rejects.toBe(failure);
    expect(build).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
  });

  it('requires the owner wallet before lookup or signing even when a linked signer is configured', async () => {
    const { client, params, dda, build, submit } = createFixture();
    client.context.linkedSignerWalletClient = client.context.walletClient;
    client.context.walletClient = undefined;
    await expect(
      client.spot.sendTip({ ...params, subaccountOwner: account.address }),
    ).rejects.toBeInstanceOf(WalletNotProvidedError);
    expect(dda).not.toHaveBeenCalled();
    expect(build).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
  });

  it('passes explicit sender and signing overrides through like withdrawV2', async () => {
    const { client, params, dda, build, submit } = createFixture();
    const overrides = {
      subaccountOwner: params.recipientSubaccount.subaccountOwner,
      chainId: 1,
      verifyingAddr: recipientDda,
    };
    await client.spot.sendTip({
      ...params,
      ...overrides,
    });
    expect(dda).toHaveBeenCalledTimes(1);
    expect(build).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(build.mock.calls[0]?.[0]).toMatchObject(overrides);
    expect(submit.mock.calls[0]?.[0]).toMatchObject(overrides);
  });

  it('rejects a zero recipient DDA before signing an owner-directed withdrawal', async () => {
    const { client, params, dda, build, submit } = createFixture();
    dda.mockResolvedValue({ address: zeroAddress });
    await expect(client.spot.sendTip(params)).rejects.toThrow(
      'Invalid tip recipient',
    );
    expect(build).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
  });
});
