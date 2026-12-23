import {
  EIP712CancelOrdersParams,
  EIP712CancelProductOrdersParams,
  EIP712ListTriggerOrdersParams,
  EIP712OrderParams,
  EIP712UpdateDependencyParams,
  getDefaultRecvTime,
  getNadoClientTypeHeaders,
  getNadoEIP712Values,
  getOrderNonce,
  getSignedTransactionRequest,
  SignableRequestType,
  SignableRequestTypeToParams,
  toIntegerString,
  WalletClientWithAccount,
  WalletNotProvidedError,
} from '@nadohq/shared';
import axios, { AxiosInstance, AxiosResponse } from 'axios';
import {
  mapServerOrderInfo,
  mapTriggerCriteria,
  mapTwapExecutionStatus,
} from './dataMappers';
import {
  TriggerCancelOrdersParams,
  TriggerCancelProductOrdersParams,
  TriggerListOrdersParams,
  TriggerListOrdersResponse,
  TriggerListOrdersUnsignedParams,
  TriggerListTwapExecutionsParams,
  TriggerListTwapExecutionsResponse,
  TriggerOrderInfo,
  TriggerPlaceOrderParams,
  TriggerPlaceOrdersParams,
  TriggerServerExecuteRequestByType,
  TriggerServerExecuteRequestType,
  TriggerServerExecuteResult,
  TriggerServerExecuteSuccessResult,
  TriggerServerQueryRequestByType,
  TriggerServerQueryRequestType,
  TriggerServerQueryResponse,
  TriggerServerQueryResponseByType,
  TriggerServerQuerySuccessResponse,
  TriggerUpdateDependencyParams,
  TwapExecutionInfo,
} from './types';
import { TriggerServerFailureError } from './types/TriggerServerFailureError';

export interface TriggerClientOpts {
  // Server URL
  url: string;
  // Wallet client for EIP712 signing
  walletClient?: WalletClientWithAccount;
  // Linked signer registered through the engine, if provided, execute requests will use this signer
  linkedSignerWalletClient?: WalletClientWithAccount;
  // If provided, identifies the calling client, sent as a header with every request
  clientType?: string;
  // If provided, returns the current time in millis and replaces Date.now() when defaulting a nonce or recvTime.
  // Pass a server-synced time (ex. from EngineClient.getTime) so signed requests survive device clock drift.
  getNowTimeMillis?: () => number;
}

/**
 * Client for all trigger service requests
 */
export class TriggerClient {
  readonly opts: TriggerClientOpts;
  readonly axiosInstance: AxiosInstance;

  constructor(opts: TriggerClientOpts) {
    this.opts = opts;
    this.axiosInstance = axios.create({
      withCredentials: true,
      // We have custom logic to validate response status and create an appropriate error
      validateStatus: () => true,
      headers: getNadoClientTypeHeaders(opts.clientType),
    });
  }

  /**
   * Sets the linked signer for requests
   *
   * @param linkedSignerWalletClient The linkedSigner to use for all signatures. Set to null to revert to the chain signer
   */
  public setLinkedSigner(
    linkedSignerWalletClient: WalletClientWithAccount | null,
  ) {
    this.opts.linkedSignerWalletClient = linkedSignerWalletClient ?? undefined;
  }

  /*
  Executes
   */

  async placeTriggerOrder(params: TriggerPlaceOrderParams) {
    return this.execute(
      'place_order',
      await this.buildPlaceOrderExecuteParams(params),
    );
  }

  async placeTriggerOrders(params: TriggerPlaceOrdersParams) {
    const executeParams: TriggerServerExecuteRequestByType['place_orders'] = {
      orders: await Promise.all(
        params.orders.map(async (orderParam) =>
          this.buildPlaceOrderExecuteParams(orderParam),
        ),
      ),
      stop_on_failure: params.stopOnFailure ?? null,
    };

    return this.execute('place_orders', executeParams);
  }

  async cancelTriggerOrders(params: TriggerCancelOrdersParams) {
    const cancelOrdersParams: EIP712CancelOrdersParams = {
      digests: params.digests,
      nonce: params.nonce ?? getOrderNonce(this.getDefaultRecvTime()),
      productIds: params.productIds,
      subaccountName: params.subaccountName,
      subaccountOwner: params.subaccountOwner,
    };
    const tx = getNadoEIP712Values('cancel_orders', cancelOrdersParams);

    const executeParams: TriggerServerExecuteRequestByType['cancel_orders'] = {
      signature: await this.sign(
        'cancel_orders',
        params.verifyingAddr,
        params.chainId,
        cancelOrdersParams,
      ),
      tx,
    };

    return this.execute('cancel_orders', executeParams);
  }

  async cancelProductOrders(params: TriggerCancelProductOrdersParams) {
    const cancelProductOrdersParams: EIP712CancelProductOrdersParams = {
      nonce: params.nonce ?? getOrderNonce(this.getDefaultRecvTime()),
      productIds: params.productIds,
      subaccountName: params.subaccountName,
      subaccountOwner: params.subaccountOwner,
    };
    const tx = getNadoEIP712Values(
      'cancel_product_orders',
      cancelProductOrdersParams,
    );

    const executeParams: TriggerServerExecuteRequestByType['cancel_product_orders'] =
      {
        signature: await this.sign(
          'cancel_product_orders',
          params.verifyingAddr,
          params.chainId,
          cancelProductOrdersParams,
        ),
        tx,
      };

    return this.execute('cancel_product_orders', executeParams);
  }

  async updateTriggerDependency(params: TriggerUpdateDependencyParams) {
    const updateDependencyParams: EIP712UpdateDependencyParams = {
      oldDigest: params.oldDigest,
      newDigest: params.newDigest,
      nonce: params.nonce ?? getOrderNonce(this.getDefaultRecvTime()),
      subaccountName: params.subaccountName,
      subaccountOwner: params.subaccountOwner,
    };
    const tx = getNadoEIP712Values('update_dependency', updateDependencyParams);

    const executeParams: TriggerServerExecuteRequestByType['update_dependency'] =
      {
        signature: await this.sign(
          'update_dependency',
          params.verifyingAddr,
          params.chainId,
          updateDependencyParams,
        ),
        tx,
      };

    return this.execute('update_dependency', executeParams);
  }

  /*
  Queries
   */
  async listOrders(
    params: TriggerListOrdersParams,
  ): Promise<TriggerListOrdersResponse> {
    const signatureParams: EIP712ListTriggerOrdersParams = {
      // Default to 90 seconds from now if no recvTime is provided
      recvTime: toIntegerString(params.recvTime ?? this.getDefaultRecvTime()),
      subaccountName: params.subaccountName,
      subaccountOwner: params.subaccountOwner,
    };

    const signature = await this.sign(
      'list_trigger_orders',
      params.verifyingAddr,
      params.chainId,
      signatureParams,
    );

    return this.queryListOrders(params, signatureParams, signature);
  }

  /**
   * Lists trigger orders for any subaccount without a signature. Needs no wallet. Only succeeds where the trigger
   * service has list-order signatures disabled (currently testnet), otherwise throws a TriggerServerFailureError
   *
   * @param params
   */
  async listOrdersUnsigned(
    params: TriggerListOrdersUnsignedParams,
  ): Promise<TriggerListOrdersResponse> {
    const signatureParams: EIP712ListTriggerOrdersParams = {
      recvTime: toIntegerString(this.getDefaultRecvTime()),
      subaccountName: params.subaccountName,
      subaccountOwner: params.subaccountOwner,
    };

    return this.queryListOrders(params, signatureParams);
  }

  async listTwapExecutions(
    params: TriggerListTwapExecutionsParams,
  ): Promise<TriggerListTwapExecutionsResponse> {
    const queryParams: TriggerServerQueryRequestByType['list_twap_executions'] =
      {
        digest: params.digest,
      };

    const baseResponse = await this.query('list_twap_executions', queryParams);

    const executions: TwapExecutionInfo[] = baseResponse.executions.map(
      (execution) => ({
        executionId: execution.execution_id,
        scheduledTime: execution.scheduled_time,
        status: mapTwapExecutionStatus(execution.status),
        updatedAt: execution.updated_at,
      }),
    );

    return {
      executions,
    };
  }

  /*
  Base Fns
   */

  async buildPlaceOrderExecuteParams(
    params: TriggerPlaceOrderParams,
  ): Promise<TriggerServerExecuteRequestByType['place_order']> {
    const orderParams: EIP712OrderParams = {
      amount: params.order.amount,
      expiration: params.order.expiration,
      price: params.order.price,
      subaccountName: params.order.subaccountName,
      subaccountOwner: params.order.subaccountOwner,
      nonce: params.nonce ?? getOrderNonce(this.getDefaultRecvTime()),
      appendix: params.order.appendix,
    };
    const signature = await this.sign(
      'place_order',
      params.verifyingAddr,
      params.chainId,
      orderParams,
    );

    return {
      id: params.id ?? null,
      order: getNadoEIP712Values('place_order', orderParams),
      trigger: mapTriggerCriteria(params.triggerCriteria),
      signature,
      product_id: params.productId,
      spot_leverage: params.spotLeverage ?? null,
      digest: params.digest ?? null,
      borrow_margin: params.borrowMargin ?? null,
      // The service rejects an explicit null here, so the key is left out entirely
      ...(params.routingMode ? { routing_mode: params.routingMode } : {}),
    };
  }

  // Default recvTime for a nonce or signature, from `opts.getNowTimeMillis` when it is set
  private getDefaultRecvTime() {
    return getDefaultRecvTime(this.opts.getNowTimeMillis?.());
  }

  protected async queryListOrders(
    params: TriggerListOrdersUnsignedParams,
    signatureParams: EIP712ListTriggerOrdersParams,
    signature?: string,
  ): Promise<TriggerListOrdersResponse> {
    const queryParams: TriggerServerQueryRequestByType['list_trigger_orders'] =
      {
        limit: params.limit,
        max_update_time: params.maxUpdateTimeInclusive,
        status_types: params.statusTypes,
        product_ids: params.productIds,
        digests: params.digests,
        trigger_types: params.triggerTypes,
        reduce_only: params.reduceOnly,
        // Omitted when unsigned; the service treats a missing signature as empty
        ...(signature !== undefined ? { signature } : {}),
        tx: getNadoEIP712Values('list_trigger_orders', signatureParams),
      };

    const baseResponse = await this.query('list_trigger_orders', queryParams);

    const orders: TriggerOrderInfo[] =
      baseResponse.orders.map(mapServerOrderInfo);

    return {
      orders,
    };
  }

  protected async sign<T extends SignableRequestType>(
    requestType: T,
    verifyingContract: string,
    chainId: number,
    params: SignableRequestTypeToParams[T],
  ) {
    // Use the linked signer if provided, otherwise use the default signer provided to the engine
    const walletClient =
      this.opts.linkedSignerWalletClient ?? this.opts.walletClient;

    if (walletClient == null) {
      throw new WalletNotProvidedError();
    }

    return getSignedTransactionRequest({
      chainId,
      requestParams: params,
      requestType,
      walletClient,
      verifyingContract,
    });
  }

  /**
   * POSTs an execute message to the trigger service and returns the successful response. Throws the failure response wrapped
   * in an TriggerServerFailureError on failure.
   *
   * @param requestType
   * @param params
   */
  protected async execute<TRequestType extends TriggerServerExecuteRequestType>(
    requestType: TRequestType,
    params: TriggerServerExecuteRequestByType[TRequestType],
  ): Promise<TriggerServerExecuteSuccessResult<TRequestType>> {
    const reqBody = {
      [requestType]: params,
    };
    const response = await this.axiosInstance.post<
      TriggerServerExecuteResult<TRequestType>
    >(`${this.opts.url}/execute`, reqBody);

    this.checkResponseStatus(response);
    this.checkServerStatus(response);

    // checkServerStatus catches the failure result and throws the error, so the cast to the success response is acceptable here
    return response.data as TriggerServerExecuteSuccessResult<TRequestType>;
  }

  protected async query<TRequestType extends TriggerServerQueryRequestType>(
    requestType: TRequestType,
    params: TriggerServerQueryRequestByType[TRequestType],
  ): Promise<TriggerServerQueryResponseByType[TRequestType]> {
    const reqBody = {
      type: requestType,
      ...params,
    };
    const response = await this.axiosInstance.post<
      TriggerServerQueryResponse<TRequestType>
    >(`${this.opts.url}/query`, reqBody);

    this.checkResponseStatus(response);
    this.checkServerStatus(response);

    // checkServerStatus throws on failure responses so the cast to the success response is acceptable here
    const successResponse = response as AxiosResponse<
      TriggerServerQuerySuccessResponse<TRequestType>
    >;

    return successResponse.data.data;
  }

  private checkResponseStatus(response: AxiosResponse) {
    if (response.status !== 200 || !response.data) {
      throw Error(
        `Unexpected response from server: ${response.status} ${response.statusText}. Data: ${response.data}`,
      );
    }
  }

  private checkServerStatus(
    response: AxiosResponse<
      TriggerServerExecuteResult | TriggerServerQueryResponse
    >,
  ) {
    if (response.data.status !== 'success') {
      throw new TriggerServerFailureError(response.data);
    }
  }
}
