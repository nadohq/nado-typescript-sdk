import { MobileSubmitTipResult } from '@nadohq/mobile-client';
import {
  approveDepositAllowance,
  depositCollateral,
  DepositCollateralParams,
  isWriteableContract,
  MOCK_ERC20_ABI,
  QUOTE_PRODUCT_ID,
  toBigInt,
  WalletNotProvidedError,
} from '@nadohq/shared';
import { zeroAddress } from 'viem';
import { BaseSpotAPI } from './BaseSpotAPI';
import {
  ApproveAllowanceParams,
  BurnNlpParams,
  MintMockERC20Params,
  MintNlpParams,
  SendTipParams,
  TransferQuoteParams,
  TransferQuoteV2Params,
  WithdrawCollateralParams,
  WithdrawCollateralV2Params,
} from './types';

export class SpotExecuteAPI extends BaseSpotAPI {
  async deposit(params: DepositCollateralParams) {
    if (!isWriteableContract(this.context.contracts.endpoint)) {
      throw new WalletNotProvidedError();
    }

    return depositCollateral({
      endpoint: this.context.contracts.endpoint,
      subaccountName: params.subaccountName,
      productId: params.productId,
      amount: params.amount,
      referralCode: params.referralCode,
    });
  }

  async withdraw(params: WithdrawCollateralParams) {
    return this.context.engineClient.withdrawCollateral({
      ...params,
      subaccountOwner: this.getSubaccountOwnerIfNeeded(params),
      chainId: this.getWalletClientChainIdIfNeeded(params),
      verifyingAddr: params.verifyingAddr ?? this.getEndpointAddress(),
    });
  }

  /**
   * Withdraws collateral to a custom recipient address via the `withdraw_collateral_v2` execute,
   * charged a dynamic fee of at most the V1 withdrawal fee. The fee is priced at execution: if it
   * exceeds the optional `maxFeeX18`, the request fails with `FEE_TOO_LOW` (2135). Use
   * `getDynamicFeeQuote` for the current fee.
   *
   * When `sendTo` is the zero address, funds are sent to the subaccount owner. When `sendTo` is a
   * non-zero address, the transaction must be signed by the subaccount owner (linked signers are
   * not permitted).
   *
   * @param params
   */
  async withdrawV2(params: WithdrawCollateralV2Params) {
    return this.context.engineClient.withdrawCollateralV2({
      ...params,
      subaccountOwner: this.getSubaccountOwnerIfNeeded(params),
      chainId: this.getWalletClientChainIdIfNeeded(params),
      verifyingAddr: params.verifyingAddr ?? this.getEndpointAddress(),
    });
  }

  async approveAllowance(params: ApproveAllowanceParams) {
    const tokenContract = await this.getTokenContractForProduct(params);
    if (!isWriteableContract(tokenContract)) {
      throw new Error(
        'Token contract does not permit writes. Is a wallet client provided?',
      );
    }

    return approveDepositAllowance({
      amount: params.amount,
      endpoint: this.context.contracts.endpoint,
      tokenContract,
    });
  }

  /**
   * Transfers quote between subaccounts under the same wallet.
   *
   * @param params
   */
  async transferQuote(params: TransferQuoteParams) {
    return this.context.engineClient.transferQuote({
      ...params,
      subaccountOwner: this.getSubaccountOwnerIfNeeded(params),
      verifyingAddr: params.verifyingAddr ?? this.getEndpointAddress(),
      chainId: this.getWalletClientChainIdIfNeeded(params),
    });
  }

  /**
   * Transfers quote between subaccounts under the same wallet, charged a dynamic fee of at
   * most the V1 transfer fee. The fee is priced at execution: if it exceeds `maxFeeX18`, the
   * request fails with `FEE_TOO_LOW` (2135). Use `getDynamicFeeQuote` for the current fee.
   *
   * @param params
   */
  async transferQuoteV2(params: TransferQuoteV2Params) {
    return this.context.engineClient.transferQuoteV2({
      ...params,
      subaccountOwner: this.getSubaccountOwnerIfNeeded(params),
      verifyingAddr: params.verifyingAddr ?? this.getEndpointAddress(),
      chainId: this.getWalletClientChainIdIfNeeded(params),
    });
  }

  /**
   * Signs a net USDT0 withdrawal to the recipient's DDA and submits it through Mobile.
   * No signed request is retained and nothing is retried. On any error, the outcome may be unknown:
   * direct the user to Tip history instead of sending again automatically.
   *
   * @throws {WalletNotProvidedError} If default signing fields or owner signing require an unavailable wallet.
   * @throws {Error} If the recipient DDA is zero or lookup, owner signing, or submission fails.
   */
  async sendTip(params: SendTipParams): Promise<MobileSubmitTipResult> {
    const { amount, ...tipParams } = params;
    const subaccountOwner = this.getSubaccountOwnerIfNeeded(params);
    const chainId = this.getWalletClientChainIdIfNeeded(params);
    const verifyingAddr = params.verifyingAddr ?? this.getEndpointAddress();
    const { address: recipientDda } =
      await this.context.indexerClient.getSubaccountDDA({
        subaccount: params.recipientSubaccount,
      });
    if (recipientDda === zeroAddress) {
      // A zero sendTo withdraws to the owner instead of the intended Tip recipient.
      throw new Error('Invalid tip recipient');
    }
    const { tx, signature } =
      await this.context.engineClient.payloadBuilder.buildWithdrawCollateralV2Payload(
        {
          subaccountOwner,
          subaccountName: params.subaccountName,
          productId: QUOTE_PRODUCT_ID,
          amount,
          sendTo: recipientDda,
          appendix: 0,
          spotLeverage: false,
          maxFeeX18: params.maxFeeX18,
          chainId,
          verifyingAddr,
        },
      );
    return this.context.mobileClient.submitTip({
      ...tipParams,
      subaccountOwner,
      chainId,
      verifyingAddr,
      withdrawal: tx,
      withdrawalSignature: signature,
    });
  }

  async mintNlp(params: MintNlpParams) {
    return this.context.engineClient.mintNlp({
      ...params,
      subaccountOwner: this.getSubaccountOwnerIfNeeded(params),
      chainId: this.getWalletClientChainIdIfNeeded(params),
      verifyingAddr: params.verifyingAddr ?? this.getEndpointAddress(),
    });
  }

  async burnNlp(params: BurnNlpParams) {
    return this.context.engineClient.burnNlp({
      ...params,
      subaccountOwner: this.getSubaccountOwnerIfNeeded(params),
      chainId: this.getWalletClientChainIdIfNeeded(params),
      verifyingAddr: params.verifyingAddr ?? this.getEndpointAddress(),
    });
  }

  async _mintMockERC20(params: MintMockERC20Params) {
    if (!this.context.walletClient) {
      throw new WalletNotProvidedError();
    }

    const config = await this.context.contracts.spotEngine.read.getConfig([
      params.productId,
    ]);

    return this.context.walletClient.writeContract({
      abi: MOCK_ERC20_ABI,
      address: config.token,
      functionName: 'mint',
      args: [this.getWalletClientAddress(), toBigInt(params.amount)],
    });
  }
}
