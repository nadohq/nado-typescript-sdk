import {
  getNadoClientTypeHeaders,
  subaccountToHex,
  WalletClientWithAccount,
  WalletNotProvidedError,
} from '@nadohq/shared';
import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { isAddress, isAddressEqual } from 'viem';
import { validateOtcExecutionResponse } from './executionResponse';
import {
  buildOtcQuoteAuthMessage,
  getOtcQuoteAuthTypedData,
  OtcQuoteAuthError,
  validateOtcAuthChallenge,
  validateOtcQuoteAuthRequestId,
  validateOtcQuoteAuthSender,
} from './quoteAuth';
import {
  getOtcAdmissionTicketExpiration,
  OTC_MAX_REQUEST_TIMEOUT_MS,
  OtcRequestError,
} from './requestError';
import { OtcResponseError } from './responseError';
import { buildOtcSiweMessage } from './siweMessage';
import {
  OtcAdmissionErrorCode,
  OtcAdmissionResult,
  OtcExecuteParams,
  OtcGetAdmissionParams,
  OtcGetAuthNonceParams,
  OtcGetExecutionStatusParams,
  OtcGetReadyParams,
  OtcLoginParams,
  OtcReadyResult,
  OtcRequestTimeoutParams,
  OtcSignQuoteAuthParams,
  OtcVerifyAuthParams,
} from './types/clientTypes';
import {
  OtcServerAuthNonce,
  OtcServerAuthSession,
  OtcServerExecutionResponse,
  OtcServerRfqAuthenticateRequest,
  OtcServerRfqStatus,
} from './types/serverTypes';

/** The only HTTP status each admission error is returned with. */
const ADMISSION_ERROR_BY_HTTP_STATUS: Record<number, OtcAdmissionErrorCode> = {
  400: 'invalid_request',
  403: 'verification_failed',
  429: 'rate_limited',
  503: 'verification_unavailable',
};

export interface OtcClientOpts {
  /**
   * OTC service origin, without a path, e.g. {@link OTC_CLIENT_ENDPOINTS}.
   */
  url: string;
  // Wallet client for private quote signatures
  walletClient?: WalletClientWithAccount;
  // Linked signer registered through the engine, for private quote signatures
  linkedSignerWalletClient?: WalletClientWithAccount;
  // If provided, identifies the calling client, sent as a header with every request
  clientType?: string;
}

/**
 * Client for the public OTC service.
 *
 * {@link OtcClient.signQuoteAuth} signs a quote socket's challenge with the signer the caller
 * names. {@link OtcClient.execute} does not sign. The caller supplies an
 * already-signed taker order. A quote is not required. {@link OtcClient.getExecutionStatus} only reads a deal; it does not
 * start or resume one.
 *
 * Execution responses are the JSON body as returned, including non-200 refusals, once it is
 * the shape documented for its endpoint and HTTP status. Branch on `status` and
 * `recovery_action`. Anything else throws {@link OtcResponseError}. No request is retried.
 *
 * {@link OtcClient.getRfqStatus} and {@link OtcClient.getAdmission} serve browser verification.
 * A ticket is passed to one `execute` call at a time and is never kept by the client.
 */
export class OtcClient {
  readonly opts: OtcClientOpts;
  readonly axiosInstance: AxiosInstance;

  constructor(opts: OtcClientOpts) {
    this.opts = opts;
    this.axiosInstance = axios.create({
      withCredentials: false,
      validateStatus: () => true,
      headers: getNadoClientTypeHeaders(opts.clientType),
    });
  }

  /**
   * Sets the linked signer for private quote signatures
   *
   * @param linkedSignerWalletClient The linkedSigner to use for all signatures. Set to null to revert to the chain signer
   */
  public setLinkedSigner(
    linkedSignerWalletClient: WalletClientWithAccount | null,
  ) {
    this.opts.linkedSignerWalletClient = linkedSignerWalletClient ?? undefined;
  }

  /**
   * Signs a typed quote socket's `auth_challenge` and returns the `authenticate` message to
   * send on that same socket. The signature only lets that socket read the subaccount owner's
   * quotes; it cannot place or authorize trades.
   *
   * The caller names the signer and the address it expects. An unnamed or missing signer is an
   * error, never a fallback to the wallet, so this cannot raise an unexpected wallet prompt.
   *
   * @throws {OtcQuoteAuthError} Before signing, when the request ID, the signer, the owner or the challenge is not as expected; after it, when the signer returned a signature the service does not accept
   */
  async signQuoteAuth(
    params: OtcSignQuoteAuthParams,
  ): Promise<OtcServerRfqAuthenticateRequest> {
    const id = validateOtcQuoteAuthRequestId(params.id);
    if (params.signer !== 'linkedSigner' && params.signer !== 'wallet') {
      throw new OtcQuoteAuthError('invalid_signer');
    }
    const signer =
      params.signer === 'linkedSigner'
        ? this.opts.linkedSignerWalletClient
        : this.opts.walletClient;
    if (!signer) {
      throw new OtcQuoteAuthError('signer_unavailable');
    }
    if (
      !isAddress(params.signerAddress, { strict: false }) ||
      !isAddressEqual(signer.account.address, params.signerAddress)
    ) {
      throw new OtcQuoteAuthError('signer_mismatch');
    }
    if (!isAddress(params.subaccountOwner, { strict: false })) {
      throw new OtcQuoteAuthError('invalid_sender');
    }
    const sender = validateOtcQuoteAuthSender(
      subaccountToHex({
        subaccountOwner: params.subaccountOwner,
        subaccountName: params.subaccountName,
      }),
    );
    const { nonce, expiration } = validateOtcAuthChallenge(
      params.challenge,
      Date.now(),
    );
    const signature = await signer.signTypedData(
      getOtcQuoteAuthTypedData({
        chainId: params.chainId,
        sender,
        nonce,
        expiration,
      }),
    );
    return buildOtcQuoteAuthMessage({
      id,
      sender,
      nonce,
      expiration,
      signature,
    });
  }

  /**
   * Logs the wallet's subaccount in for private quotes: fetches a nonce, signs the SIWE text
   * with the linked signer (or the wallet) and verifies it. On success the browser holds the
   * session cookie; open a new quote socket afterwards, since a socket keeps the session it
   * had at its handshake. Throws on a non-200; the message carries the service's `error` code.
   *
   * @deprecated Cookie sessions do not survive browsers that block cross-site cookies. Open the
   * socket with `auth=typed` and use {@link OtcClient.signQuoteAuth}.
   */
  async login(params: OtcLoginParams): Promise<OtcServerAuthSession> {
    const { walletClient, linkedSignerWalletClient } = this.opts;
    if (!walletClient) {
      throw new WalletNotProvidedError();
    }
    const sender = subaccountToHex({
      subaccountOwner: walletClient.account.address,
      subaccountName: params.subaccountName,
    });
    const signer = linkedSignerWalletClient ?? walletClient;
    const nonce = await this.getAuthNonce({ sender });
    const message = buildOtcSiweMessage({
      domain: params.domain,
      uri: params.uri,
      chainId: params.chainId,
      address: signer.account.address,
      nonce: nonce.nonce,
      issuedAtMs: nonce.issued_at_ms,
      sender,
    });
    const signature = await signer.signMessage({ message });
    return this.verifyAuth({ message, signature });
  }

  /**
   * First step of {@link OtcClient.login}, for signing outside the client. Build the message
   * with `buildOtcSiweMessage`, sign it, and pass it to {@link OtcClient.verifyAuth} within
   * 60s. Throws on a non-200.
   *
   * @deprecated Use {@link OtcClient.signQuoteAuth}.
   */
  async getAuthNonce(
    params: OtcGetAuthNonceParams,
  ): Promise<OtcServerAuthNonce> {
    return this.postAuth('/v1/auth/nonce', { sender: params.sender });
  }

  /**
   * Last step of {@link OtcClient.login}, for signing outside the client. Throws on a non-200;
   * the message carries the service's `error` code.
   *
   * @deprecated Use {@link OtcClient.signQuoteAuth}.
   */
  async verifyAuth(params: OtcVerifyAuthParams): Promise<OtcServerAuthSession> {
    return this.postAuth('/v1/auth/verify', {
      message: params.message,
      signature: params.signature,
    });
  }

  /**
   * Reads whether public quotes are on and whether this client must pass browser verification.
   *
   * @throws {OtcResponseError} When there is no HTTP 200 response of the documented shape
   */
  async getRfqStatus(
    params: OtcRequestTimeoutParams = {},
  ): Promise<OtcServerRfqStatus> {
    const response = await this.request({
      method: 'get',
      url: `${this.opts.url}/v1/rfqs/status`,
      timeout: params.timeoutMs,
    });
    if (response.status !== 200) {
      throw new OtcResponseError('unexpected_status', response.status);
    }
    const data = response.data as Partial<OtcServerRfqStatus> | null;
    const sitekey = data?.turnstile_sitekey;
    const isRequired = data?.browser_verification_required;
    if (
      typeof data !== 'object' ||
      data === null ||
      typeof data.public_quotes_enabled !== 'boolean' ||
      typeof data.browser_verification_enabled !== 'boolean' ||
      typeof isRequired !== 'boolean' ||
      // Required only while enabled, and a sitekey exactly when required.
      (isRequired && !data.browser_verification_enabled) ||
      (isRequired ? typeof sitekey !== 'string' || !sitekey : sitekey !== null)
    ) {
      throw new OtcResponseError('malformed_response', response.status);
    }
    return {
      public_quotes_enabled: data.public_quotes_enabled,
      browser_verification_enabled: data.browser_verification_enabled,
      browser_verification_required: isRequired,
      turnstile_sitekey: sitekey ?? null,
    };
  }

  /**
   * Exchanges a Turnstile token for a browser verification ticket. Present the ticket with
   * `buildOtcRfqAdmitMessage` on a quote socket and as `admissionTicket` on
   * {@link OtcClient.execute}. A token is single use: after a rejection, verify again.
   *
   * @throws {OtcResponseError} When the response is none of the documented outcomes
   */
  async getAdmission(
    params: OtcGetAdmissionParams,
  ): Promise<OtcAdmissionResult> {
    const response = await this.request({
      method: 'post',
      url: `${this.opts.url}/v1/admission`,
      data: { token: params.token },
      timeout: params.timeoutMs,
    });
    if (response.status === 204) {
      return { status: 'not_required' };
    }
    const data =
      typeof response.data === 'object' && response.data !== null
        ? (response.data as Record<string, unknown>)
        : {};
    if (response.status === 200) {
      const { ticket, expires_at_ms: expiresAtMs } = data;
      // The ticket states its own expiration; the body must say the same.
      if (
        data.error !== undefined ||
        typeof ticket !== 'string' ||
        typeof expiresAtMs !== 'number' ||
        getOtcAdmissionTicketExpiration(ticket) !== expiresAtMs
      ) {
        throw new OtcResponseError('malformed_response', response.status);
      }
      return { status: 'admitted', ticket, expiresAtMs };
    }
    const error = ADMISSION_ERROR_BY_HTTP_STATUS[response.status];
    // The same HTTP status with another error is not from the admission exchange, e.g. a
    // denied address or a service that is not ready.
    if (!error || data.error !== error) {
      throw new OtcResponseError('unexpected_status', response.status);
    }
    // A rejection issues nothing.
    if (data.ticket !== undefined || data.expires_at_ms !== undefined) {
      throw new OtcResponseError('malformed_response', response.status);
    }
    const retryAfter: unknown = response.headers['retry-after'];
    const retryAfterMs =
      typeof retryAfter === 'string' && /^\d+$/.test(retryAfter)
        ? Number(retryAfter) * 1000
        : undefined;
    return {
      status: 'rejected',
      error,
      // A delay too large to represent is no delay to wait out.
      ...(Number.isSafeInteger(retryAfterMs) ? { retryAfterMs } : {}),
    };
  }

  /**
   * Submits a signed taker order, once. Nothing here resends it.
   *
   * A returned `failure` with `BROWSER_VERIFICATION_REQUIRED` is the service's complete HTTP 403
   * refusal of this request, so this request was not accepted. It says nothing about an earlier
   * attempt with the same `dealId`. After a thrown {@link OtcResponseError} the outcome is
   * unknown: read the deal with {@link OtcClient.getExecutionStatus} and do not resubmit.
   *
   * @throws {OtcRequestError} Before sending, when `admissionTicket` or `timeoutMs` is malformed
   * @throws {OtcResponseError} When there is no response of the documented shape for this deal
   */
  async execute(params: OtcExecuteParams): Promise<OtcServerExecutionResponse> {
    if (
      params.admissionTicket !== undefined &&
      getOtcAdmissionTicketExpiration(params.admissionTicket) === undefined
    ) {
      throw new OtcRequestError('invalid_admission_ticket');
    }
    // Read once: the response is checked against the deal that was sent, whatever the caller
    // does to `params` meanwhile.
    const { dealId } = params;
    const response = await this.request({
      method: 'post',
      url: `${this.opts.url}/v1/executor`,
      data: {
        deal_id: dealId,
        taker: params.taker,
        ...(params.pricerId ? { pricer_id: params.pricerId } : {}),
      },
      // Only on this request: a ticket in the instance defaults would leak to other routes.
      headers:
        params.admissionTicket !== undefined
          ? { 'x-otc-admission': params.admissionTicket }
          : undefined,
      timeout: params.timeoutMs,
    });
    return validateOtcExecutionResponse({
      endpoint: 'execute',
      httpStatus: response.status,
      data: response.data,
      dealId,
    });
  }

  /**
   * Reads one execution. Use it after a lost or unusable `execute` response, a refresh, or
   * `wait`. It needs no browser verification ticket. A failed read proves nothing about the
   * deal.
   *
   * @throws {OtcResponseError} When there is no response of the documented shape for this deal
   */
  async getExecutionStatus(
    params: OtcGetExecutionStatusParams,
  ): Promise<OtcServerExecutionResponse> {
    const { dealId, takerDigest } = params;
    const response = await this.request({
      method: 'post',
      url: `${this.opts.url}/v1/executor/status`,
      data: { deal_id: dealId, taker_digest: takerDigest },
      timeout: params.timeoutMs,
    });
    return validateOtcExecutionResponse({
      endpoint: 'status',
      httpStatus: response.status,
      data: response.data,
      dealId,
      takerDigest,
    });
  }

  /**
   * Checks that quote and deal product scopes overlap for a route. An omitted `pricerId`
   * asks the service default. A direct execution needs a matching deal worker, not a prior quote.
   */
  async getReady(params: OtcGetReadyParams = {}): Promise<OtcReadyResult> {
    const response = await this.axiosInstance.get(`${this.opts.url}/ready`, {
      params: params.pricerId ? { pricer_id: params.pricerId } : undefined,
    });
    return {
      httpStatus: response.status,
      ready: response.status === 200,
    };
  }

  /** The login routes need credentials. */
  private async postAuth<T>(path: string, body: unknown): Promise<T> {
    const response = await this.axiosInstance.post(
      `${this.opts.url}${path}`,
      body,
      { withCredentials: true },
    );
    this.checkResponseStatus(response);
    return response.data as T;
  }

  private checkResponseStatus(response: AxiosResponse) {
    if (response.status !== 200 || !response.data) {
      throw Error(
        `Unexpected response from server: ${response.status} ${response.statusText}. Data: ${JSON.stringify(response.data)}`,
      );
    }
  }

  /**
   * Sends one request, once: a redirect is returned as the response it is, never followed. A
   * request that got no HTTP response throws without the Axios error, which holds the
   * request's headers and body.
   */
  private async request(
    config: AxiosRequestConfig,
  ): Promise<AxiosResponse<unknown>> {
    // Axios reads a zero timeout as no timeout at all.
    if (
      config.timeout !== undefined &&
      !(
        Number.isInteger(config.timeout) &&
        config.timeout > 0 &&
        config.timeout <= OTC_MAX_REQUEST_TIMEOUT_MS
      )
    ) {
      throw new OtcRequestError('invalid_timeout');
    }
    try {
      return await this.axiosInstance.request<unknown>({
        ...config,
        // Never XHR, which follows a redirect by sending the request again and cannot be
        // told not to.
        adapter: ['http', 'fetch'],
        maxRedirects: 0,
      });
    } catch (error) {
      if (!axios.isAxiosError(error)) {
        throw error;
      }
      throw new OtcResponseError(
        // Axios reports its own timeout as an aborted connection.
        error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
          ? 'timeout'
          : 'transport',
      );
    }
  }
}
