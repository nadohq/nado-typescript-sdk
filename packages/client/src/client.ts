import { WalletClientWithAccount } from '@nadohq/shared';
import { MarketAPI } from './apis/market';
import { PerpAPI } from './apis/perp';
import { RewardsAPI } from './apis/rewards';
import { SpotAPI } from './apis/spot';
import { SubaccountAPI } from './apis/subaccount';
import { WebsocketAPI } from './apis/ws';
import { createClientContext, NadoClientContext } from './context';

/**
 * Client for querying and executing against Nado Clearinghouse.
 * Usually not instantiated directly. Instead, use {@link createNadoClient:CLIENT}.
 */
export class NadoClient {
  context!: NadoClientContext;
  market!: MarketAPI;
  subaccount!: SubaccountAPI;
  spot!: SpotAPI;
  perp!: PerpAPI;
  rewards!: RewardsAPI;
  ws!: WebsocketAPI;

  constructor(context: NadoClientContext) {
    this.setupFromContext(context);
  }

  /**
   * Sets the linked signer for the client. Set to null to revert to the chain signer.
   * @param linkedSignerWalletClient
   */
  setLinkedSigner(linkedSignerWalletClient: WalletClientWithAccount | null) {
    // This is a bit ugly, but works for now
    this.context.linkedSignerWalletClient =
      linkedSignerWalletClient ?? undefined;
    this.context.engineClient.setLinkedSigner(linkedSignerWalletClient);
    this.context.indexerClient.setLinkedSigner(linkedSignerWalletClient);
    this.context.triggerClient.setLinkedSigner(linkedSignerWalletClient);
    this.context.mobileClient.setLinkedSigner(linkedSignerWalletClient);
    this.context.otcClient.setLinkedSigner(linkedSignerWalletClient);
  }

  /**
   * Sets the WalletClient for the client. Will cause a full reload of the current context.
   * @param walletClient
   */
  setWalletClient(walletClient: NadoClientContext['walletClient']) {
    const newContext = createClientContext(
      {
        contractAddresses: this.context.contractAddresses,
        engineEndpoint: this.context.engineClient.opts.url,
        indexerEndpoint: this.context.indexerClient.opts.url,
        rewardsEndpoint: this.context.indexerClient.opts.rewardsUrl,
        triggerEndpoint: this.context.triggerClient.opts.url,
        mobileEndpoint: this.context.mobileClient.opts.url,
        nuanzeEndpoint: this.context.nuanzeClient.opts.url,
        otcEndpoint: this.context.otcClient.opts.url,
        clientType: this.context.clientType,
        mobileLoginSession: this.context.mobileClient.opts.loginSession,
        getNowTimeMillis: this.context.engineClient.opts.getNowTimeMillis,
      },
      {
        walletClient,
        // No need to call setLinkedSigner as this property doesn't change
        linkedSignerWalletClient: this.context.linkedSignerWalletClient,
        publicClient: this.context.publicClient,
      },
    );
    this.setupFromContext(newContext);
  }

  private setupFromContext(context: NadoClientContext) {
    this.context = context;
    this.market = new MarketAPI(context);
    this.subaccount = new SubaccountAPI(context);
    this.spot = new SpotAPI(context);
    this.perp = new PerpAPI(context);
    this.rewards = new RewardsAPI(context);
    this.ws = new WebsocketAPI(context);
  }
}
