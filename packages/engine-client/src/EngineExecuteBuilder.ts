import {
  EIP712OrderParams,
  EIP712OrderSignerValues,
  getDefaultRecvTime,
  getNadoEIP712Values,
  getOrderNonce,
  SignableRequestType,
  SignableRequestTypeToParams,
  SignedTx,
  toIntegerString,
} from '@nadohq/shared';
import { EngineBaseClient } from './EngineBaseClient';
import {
  EngineExecuteRequestParamsByType,
  EngineOrderSignerParams,
  EngineServerExecutePlaceOrderPayload,
  EngineServerExecuteRequestByType,
  SignatureParamsOrSignature,
  WithBaseEngineExecuteParams,
  WithSignature,
} from './types';

/**
 * Builds execute payloads as expected by the server.
 * @param nonce A nonce is computed when one is not provided.
 * @param signature A signature is computed when one is not provided.
 */
export class EngineExecuteBuilder {
  readonly engineClient: EngineBaseClient;

  constructor(engineClient: EngineBaseClient) {
    this.engineClient = engineClient;
  }

  /**
   * Builds server payload for the `liquidate_subaccount` execute action.
   * @param clientParams Client LiquidateSubaccount params.
   * @returns `liquidate_subaccount` payload
   */
  async buildLiquidateSubaccountPayload(
    clientParams: EngineExecuteRequestParamsByType['liquidate_subaccount'],
  ): Promise<EngineServerExecuteRequestByType['liquidate_subaccount']> {
    const nonce = await this.getTxNonceIfNeeded(clientParams);
    const paramsWithNonce = { ...clientParams, nonce };

    const tx = getNadoEIP712Values('liquidate_subaccount', paramsWithNonce);
    const signature = await this.getSignatureIfNeeded(
      'liquidate_subaccount',
      paramsWithNonce,
    );

    return {
      signature,
      tx,
    };
  }

  /**
   * Builds server payload for the `withdraw_collateral` execute action.
   * @param clientParams Client WithdrawCollateral params.
   * @returns `liquidate_subaccount` payload
   */
  async buildWithdrawCollateralPayload(
    clientParams: EngineExecuteRequestParamsByType['withdraw_collateral'],
  ): Promise<EngineServerExecuteRequestByType['withdraw_collateral']> {
    const nonce = await this.getTxNonceIfNeeded(clientParams);
    const paramsWithNonce = { ...clientParams, nonce };

    const signature = await this.getSignatureIfNeeded(
      'withdraw_collateral',
      paramsWithNonce,
    );

    const tx = getNadoEIP712Values('withdraw_collateral', paramsWithNonce);
    return {
      signature,
      tx,
      spot_leverage: clientParams.spotLeverage ?? null,
    };
  }

  /**
   * Builds server payload for the `withdraw_collateral_v2` execute action.
   * @param clientParams Client WithdrawCollateralV2 params.
   * @returns `withdraw_collateral_v2` payload
   */
  async buildWithdrawCollateralV2Payload(
    clientParams: EngineExecuteRequestParamsByType['withdraw_collateral_v2'],
  ): Promise<EngineServerExecuteRequestByType['withdraw_collateral_v2']> {
    const nonce = await this.getTxNonceIfNeeded(clientParams);
    const paramsWithNonce = { ...clientParams, nonce };

    const signature = await this.getSignatureIfNeeded(
      'withdraw_collateral_v2',
      paramsWithNonce,
    );

    const tx = getNadoEIP712Values('withdraw_collateral_v2', paramsWithNonce);
    return {
      signature,
      tx,
      spot_leverage: clientParams.spotLeverage ?? null,
      // Explicit 0 is meaningful ("only execute while the fee is free"), so check for null only
      max_fee_x18:
        clientParams.maxFeeX18 != null
          ? toIntegerString(clientParams.maxFeeX18)
          : undefined,
    };
  }

  /**
   * Builds server payload for the `place_order` execute action.
   *
   * @param clientParams Client PlaceOrder params.
   * @returns `place_order` payload
   */
  async buildPlaceOrderPayload(
    clientParams: EngineExecuteRequestParamsByType['place_order'],
  ): Promise<EngineServerExecutePlaceOrderPayload> {
    const nonce = this.getOrderNonceIfNeeded(clientParams);
    const orderWithNonce = { ...clientParams.order, nonce };

    const signature = await this.getSignatureIfNeeded('place_order', {
      // Gets expected type (signature params from `clientParams` and order params from `orderWithNonce`)
      ...clientParams,
      ...orderWithNonce,
    });

    return this.buildPlaceOrderPayloadSync({
      ...clientParams,
      order: orderWithNonce,
      signature,
    });
  }

  /**
   * Synchronously builds server payload for the `place_order` execute action.
   *
   * @param clientParams Client PlaceOrder params.
   * @returns `place_order` payload
   */
  buildPlaceOrderPayloadSync(
    clientParams: WithSignature<
      EngineExecuteRequestParamsByType['place_order'] & {
        order: EIP712OrderParams;
      }
    >,
  ): EngineServerExecutePlaceOrderPayload {
    const orderEIP712Values = getNadoEIP712Values(
      'place_order',
      clientParams.order,
    );

    return {
      payload: {
        id: clientParams.id ?? null,
        product_id: clientParams.productId,
        order: orderEIP712Values,
        signature: clientParams.signature,
        spot_leverage: clientParams.spotLeverage ?? null,
        borrow_margin: clientParams.borrowMargin ?? null,
      },
      orderParams: clientParams.order,
    };
  }

  /**
   * Builds server payload for the `place_orders` execute action.
   * @param clientParams Client PlaceOrders params.
   * @returns `place_orders` payload
   */
  async buildPlaceOrdersPayload(
    clientParams: EngineExecuteRequestParamsByType['place_orders'],
  ): Promise<EngineServerExecuteRequestByType['place_orders']> {
    return {
      orders: await Promise.all(
        clientParams.orders.map(async (orderParams) => {
          const payload = await this.buildPlaceOrderPayload(orderParams);
          return payload.payload;
        }),
      ),
      stop_on_failure: clientParams.stopOnFailure ?? null,
    };
  }

  /**
   * Builds server payload for the `cancel_orders` execute action. As such, requires a signature to be given
   *
   * @param clientParams Client CancelOrders params.
   * @returns `cancel_orders` payload
   */
  async buildCancelOrdersPayload(
    clientParams: EngineExecuteRequestParamsByType['cancel_orders'],
  ): Promise<EngineServerExecuteRequestByType['cancel_orders']> {
    const nonce = this.getOrderNonceIfNeeded(clientParams);
    const paramsWithNonce = { ...clientParams, nonce };
    const signature = await this.getSignatureIfNeeded(
      'cancel_orders',
      paramsWithNonce,
    );

    return this.buildCancelOrdersPayloadSync({
      ...paramsWithNonce,
      signature,
    });
  }

  /**
   * Synchronously builds server payload for the `cancel_orders` execute action.
   *
   * @param clientParams Client CancelOrders params.
   * @returns `cancel_orders` payload
   */
  buildCancelOrdersPayloadSync(
    clientParams: WithSignature<
      EngineExecuteRequestParamsByType['cancel_orders'] & { nonce: string }
    >,
  ): EngineServerExecuteRequestByType['cancel_orders'] {
    const tx = getNadoEIP712Values('cancel_orders', clientParams);

    return {
      tx,
      signature: clientParams.signature,
      required_unfilled_amount: clientParams.requiredUnfilledAmount
        ? toIntegerString(clientParams.requiredUnfilledAmount)
        : undefined,
    };
  }

  /**
   * Builds server payload for the `cancel_product_orders` execute action.
   * @param clientParams Client CancelProductOrders params.
   * @returns `cancel_product_orders` payload
   */
  async buildCancelProductOrdersPayload(
    clientParams: EngineExecuteRequestParamsByType['cancel_product_orders'],
  ): Promise<EngineServerExecuteRequestByType['cancel_product_orders']> {
    const nonce = this.getOrderNonceIfNeeded(clientParams);
    const paramsWithNonce = { ...clientParams, nonce };

    const tx = getNadoEIP712Values('cancel_product_orders', paramsWithNonce);
    const signature = await this.getSignatureIfNeeded(
      'cancel_product_orders',
      paramsWithNonce,
    );

    return {
      tx,
      signature,
    };
  }

  /**
   * Builds server payload for the `link_signer` execute action.
   *
   * @param clientParams Client LinkSigner params.
   * @returns `link_signer` payload
   */
  async buildLinkSignerPayload(
    clientParams: EngineExecuteRequestParamsByType['link_signer'],
  ): Promise<EngineServerExecuteRequestByType['link_signer']> {
    const nonce = await this.getTxNonceIfNeeded(clientParams);
    const paramsWithNonce = { ...clientParams, nonce };

    const tx = getNadoEIP712Values('link_signer', paramsWithNonce);
    const signature = await this.getSignatureIfNeeded(
      'link_signer',
      paramsWithNonce,
    );

    return {
      tx,
      signature,
    };
  }

  /**
   * Builds server payload for the `add_order_signer` execute action.
   *
   * @param clientParams Client OrderSigner params.
   * @returns `add_order_signer` payload
   */
  async buildAddOrderSignerPayload(
    clientParams: EngineExecuteRequestParamsByType['add_order_signer'],
  ): Promise<EngineServerExecuteRequestByType['add_order_signer']> {
    return this.buildOrderSignerPayload('add_order_signer', clientParams);
  }

  /**
   * Builds server payload for the `delete_order_signer` execute action.
   *
   * @param clientParams Client OrderSigner params.
   * @returns `delete_order_signer` payload
   */
  async buildDeleteOrderSignerPayload(
    clientParams: EngineExecuteRequestParamsByType['delete_order_signer'],
  ): Promise<EngineServerExecuteRequestByType['delete_order_signer']> {
    return this.buildOrderSignerPayload('delete_order_signer', clientParams);
  }

  /**
   * Builds server payload for the `transfer_quote` execute action.
   *
   * @param clientParams Client TransferQuote params.
   * @returns `transfer_quote` payload
   */
  async buildTransferQuotePayload(
    clientParams: EngineExecuteRequestParamsByType['transfer_quote'],
  ): Promise<EngineServerExecuteRequestByType['transfer_quote']> {
    const nonce = await this.getTxNonceIfNeeded(clientParams);
    const paramsWithNonce = { ...clientParams, nonce };

    const tx = getNadoEIP712Values('transfer_quote', paramsWithNonce);
    const signature = await this.getSignatureIfNeeded(
      'transfer_quote',
      paramsWithNonce,
    );

    return {
      tx,
      signature,
    };
  }

  /**
   * Builds server payload for the `transfer_quote_v2` execute action. V2 signs the same
   * `TransferQuote` struct as V1; `max_fee_x18` is not signed.
   *
   * @param clientParams Client TransferQuoteV2 params.
   * @returns `transfer_quote_v2` payload
   */
  async buildTransferQuoteV2Payload(
    clientParams: EngineExecuteRequestParamsByType['transfer_quote_v2'],
  ): Promise<EngineServerExecuteRequestByType['transfer_quote_v2']> {
    const { maxFeeX18, ...transferQuoteParams } = clientParams;
    const payload = await this.buildTransferQuotePayload(transferQuoteParams);

    return {
      ...payload,
      max_fee_x18: toIntegerString(maxFeeX18),
    };
  }

  /**
   * Builds server payload for the `mint_nlp` execute action.
   * @param clientParams Client MintNlp params.
   * @returns `mint_nlp` payload
   */
  async buildMintNlpPayload(
    clientParams: EngineExecuteRequestParamsByType['mint_nlp'],
  ): Promise<EngineServerExecuteRequestByType['mint_nlp']> {
    const nonce = await this.getTxNonceIfNeeded(clientParams);
    const paramsWithNonce = { ...clientParams, nonce };

    const tx = getNadoEIP712Values('mint_nlp', paramsWithNonce);
    const signature = await this.getSignatureIfNeeded(
      'mint_nlp',
      paramsWithNonce,
    );

    return {
      signature,
      tx,
      spot_leverage: clientParams.spotLeverage ?? null,
    };
  }

  /**
   * Builds server payload for the `burn_nlp` execute action.
   * @param clientParams Client BurnNlp params.
   * @returns `burn_nlp` payload
   */
  async buildBurnNlpPayload(
    clientParams: EngineExecuteRequestParamsByType['burn_nlp'],
  ): Promise<EngineServerExecuteRequestByType['burn_nlp']> {
    const nonce = await this.getTxNonceIfNeeded(clientParams);
    const paramsWithNonce = { ...clientParams, nonce };

    const tx = getNadoEIP712Values('burn_nlp', paramsWithNonce);
    const signature = await this.getSignatureIfNeeded(
      'burn_nlp',
      paramsWithNonce,
    );

    return {
      signature,
      tx,
    };
  }

  protected async getSignatureIfNeeded<T extends SignableRequestType>(
    requestType: T,
    paramsWithNonce: SignatureParamsOrSignature &
      SignableRequestTypeToParams[T],
  ) {
    if ('signature' in paramsWithNonce) {
      return paramsWithNonce.signature;
    }

    return await this.engineClient.sign(
      requestType,
      paramsWithNonce.verifyingAddr,
      paramsWithNonce.chainId,
      paramsWithNonce,
    );
  }

  /**
   * Add and delete share the `LinkSigner` tx shape; only the EIP712 primary type differs.
   */
  private async buildOrderSignerPayload(
    requestType: 'add_order_signer' | 'delete_order_signer',
    clientParams: EngineOrderSignerParams,
  ): Promise<SignedTx<EIP712OrderSignerValues>> {
    const nonce = await this.getTxNonceIfNeeded(clientParams);
    const paramsWithNonce = { ...clientParams, nonce };

    const tx = getNadoEIP712Values(requestType, paramsWithNonce);
    const signature = await this.getSignatureIfNeeded(
      requestType,
      paramsWithNonce,
    );

    return {
      tx,
      signature,
    };
  }

  protected async getTxNonceIfNeeded(
    params: WithBaseEngineExecuteParams<{ subaccountOwner: string }>,
  ) {
    if (params.nonce) {
      return params.nonce;
    }
    return await this.engineClient.getTxNonce(params.subaccountOwner);
  }

  protected getOrderNonceIfNeeded(
    params: WithBaseEngineExecuteParams<unknown>,
  ) {
    if (params.nonce) {
      return params.nonce;
    }
    return getOrderNonce(
      getDefaultRecvTime(this.engineClient.opts.getNowTimeMillis?.()),
    );
  }
}
