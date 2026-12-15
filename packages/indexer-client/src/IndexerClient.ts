import {
  NLP_PRODUCT_ID,
  ProductEngineType,
  QUOTE_PRODUCT_ID,
  subaccountFromHex,
  toBigNumber,
  toIntegerString,
} from '@nadohq/shared';
import BigNumber from 'bignumber.js';

import { IndexerBaseClient } from './IndexerBaseClient';
import {
  BaseIndexerPaginatedEvent,
  CollateralEventType,
  GetIndexerPaginatedClosedPositionsParams,
  GetIndexerPaginatedClosedPositionsResponse,
  GetIndexerPaginatedInterestFundingPaymentsResponse,
  GetIndexerPaginatedLeaderboardParams,
  GetIndexerPaginatedLeaderboardResponse,
  GetIndexerPaginatedOrdersParams,
  GetIndexerPaginatedOrdersResponse,
  GetIndexerSubaccountCollateralEventsParams,
  GetIndexerSubaccountCollateralEventsResponse,
  GetIndexerSubaccountInterestFundingPaymentsParams,
  GetIndexerSubaccountLiquidationEventsParams,
  GetIndexerSubaccountLiquidationEventsResponse,
  GetIndexerSubaccountMatchEventParams,
  GetIndexerSubaccountMatchEventsResponse,
  GetIndexerSubaccountNlpEventsParams,
  GetIndexerSubaccountNlpEventsResponse,
  GetIndexerSubaccountSettlementEventsParams,
  GetIndexerSubaccountSettlementEventsResponse,
  IndexerCollateralEvent,
  IndexerEventPerpStateSnapshot,
  IndexerEventSpotStateSnapshot,
  IndexerEventWithTx,
  IndexerLiquidationEvent,
  IndexerNlpEvent,
  IndexerSettlementEvent,
  NadoLiquidateSubaccountTx,
  PaginatedIndexerEventsResponse,
} from './types';

/**
 * `product_id` of a `liquidate_subaccount` tx that finalizes the subaccount (`type(uint32).max`)
 */
const FINALIZE_SUBACCOUNT_PRODUCT_ID = 4294967295;

/**
 * Max `limit` the indexer accepts for positions; larger values are clamped to it
 */
const MAX_POSITIONS_LIMIT = 500;

/**
 * Whether a `liquidate_subaccount` tx liquidated any of the given products. A spread liquidation
 * encodes its perp and spot products in `product_id`, and a finalization is not tied to a single
 * product; the events of a product it did not touch have no balance change.
 *
 * @param tx
 * @param productIds
 */
function isLiquidationOfProducts(
  tx: NadoLiquidateSubaccountTx['liquidate_subaccount'],
  productIds: Set<number>,
): boolean {
  if (tx.product_id === FINALIZE_SUBACCOUNT_PRODUCT_ID) {
    return true;
  }
  if (tx.is_encoded_spread) {
    return (
      productIds.has(tx.product_id >>> 16) ||
      productIds.has(tx.product_id & 0xffff)
    );
  }
  return productIds.has(tx.product_id);
}

/**
 * Indexer client providing paginated queries for historical data from the Nado indexer service
 */
export class IndexerClient extends IndexerBaseClient {
  async getPaginatedSubaccountMatchEvents(
    params: GetIndexerSubaccountMatchEventParams,
  ): Promise<GetIndexerSubaccountMatchEventsResponse> {
    const {
      startCursor,
      maxTimestampInclusive,
      limit: requestedLimit,
      subaccountName,
      subaccountOwner,
      isolated,
      productIds,
    } = params;

    const limit = requestedLimit + 1;
    const events = await this.getMatchEvents({
      startCursor,
      maxTimestampInclusive,
      limit,
      subaccounts: [{ subaccountName, subaccountOwner }],
      productIds,
      isolated,
    });

    return this.getPaginationEventsResponse(events, requestedLimit);
  }

  async getPaginatedSubaccountNlpEvents(
    params: GetIndexerSubaccountNlpEventsParams,
  ): Promise<GetIndexerSubaccountNlpEventsResponse> {
    const {
      startCursor,
      maxTimestampInclusive,
      limit: requestedLimit,
      subaccountName,
      subaccountOwner,
    } = params;

    // There are 2 events per mint/burn for spot - one associated with the NLP product & the other with the primary quote
    const limit = requestedLimit + 1;
    const baseResponse = await this.getEvents({
      startCursor,
      maxTimestampInclusive,
      eventTypes: ['mint_nlp', 'burn_nlp'],
      limit: {
        type: 'txs',
        value: limit,
      },
      subaccounts: [{ subaccountName, subaccountOwner }],
    });

    // Now aggregate results by the submission index, use map to maintain insertion order
    const eventsBySubmissionIdx = new Map<string, IndexerNlpEvent>();

    baseResponse.forEach((event) => {
      const mappedEvent = (() => {
        const existingEvent = eventsBySubmissionIdx.get(event.submissionIndex);
        if (existingEvent) {
          return existingEvent;
        }

        const newEvent: IndexerNlpEvent = {
          nlpDelta: toBigNumber(0),
          primaryQuoteDelta: toBigNumber(0),
          timestamp: event.timestamp,
          submissionIndex: event.submissionIndex,
          tx: event.tx,
          ...subaccountFromHex(event.subaccount),
        };
        eventsBySubmissionIdx.set(event.submissionIndex, newEvent);

        return newEvent;
      })();

      const balanceDelta = event.state.postBalance.amount.minus(
        event.state.preBalance.amount,
      );

      const productId = event.state.market.productId;
      if (productId === QUOTE_PRODUCT_ID) {
        mappedEvent.primaryQuoteDelta = balanceDelta;
      } else if (productId === NLP_PRODUCT_ID) {
        mappedEvent.nlpDelta = balanceDelta;
      } else {
        throw Error(`Invalid product ID for NLP event ${productId}`);
      }
    });

    // Force cast to get rid of the `Partial`
    const events = Array.from(eventsBySubmissionIdx.values());
    return this.getPaginationEventsResponse(events, requestedLimit);
  }

  async getPaginatedSubaccountCollateralEvents(
    params: GetIndexerSubaccountCollateralEventsParams,
  ): Promise<GetIndexerSubaccountCollateralEventsResponse> {
    const {
      startCursor,
      maxTimestampInclusive,
      limit: requestedLimit,
      subaccountName,
      subaccountOwner,
      eventTypes,
      isolated,
    } = params;

    const limit = requestedLimit + 1;
    const baseResponse = await this.getEvents({
      startCursor,
      maxTimestampInclusive,
      eventTypes: eventTypes ?? [
        'deposit_collateral',
        'withdraw_collateral',
        'withdraw_collateral_v2',
        'transfer_quote',
        'transfer_quote_v2',
      ],
      limit: {
        type: 'txs',
        value: limit,
      },
      subaccounts: [{ subaccountName, subaccountOwner }],
      isolated,
    });

    const events = baseResponse.map((event): IndexerCollateralEvent => {
      if (event.state.type !== ProductEngineType.SPOT) {
        throw Error('Incorrect event state for collateral event');
      }

      return {
        timestamp: event.timestamp,
        // This cast is safe as the query param restricts to collateral events
        eventType: event.eventType as CollateralEventType,
        submissionIndex: event.submissionIndex,
        snapshot: event.state,
        amount: event.state.postBalance.amount.minus(
          event.state.preBalance.amount,
        ),
        newAmount: event.state.postBalance.amount,
        tx: event.tx,
        ...subaccountFromHex(event.subaccount),
      };
    });

    return this.getPaginationEventsResponse(events, requestedLimit);
  }

  async getPaginatedSubaccountOrders(
    params: GetIndexerPaginatedOrdersParams,
  ): Promise<GetIndexerPaginatedOrdersResponse> {
    const {
      startCursor,
      maxTimestampInclusive,
      limit: requestedLimit,
      subaccountName,
      subaccountOwner,
      productIds,
      triggerTypes,
      isolated,
    } = params;

    const limit = requestedLimit + 1;
    const baseResponse = await this.getOrders({
      startCursor,
      maxTimestampInclusive,
      subaccounts: [{ subaccountName, subaccountOwner }],
      limit,
      productIds,
      triggerTypes,
      isolated,
    });

    // Same pagination meta logic as events, but duplicate for now as this return type is slightly different
    const truncatedOrders = baseResponse.slice(0, requestedLimit);
    const hasMore = baseResponse.length > truncatedOrders.length;
    return {
      meta: {
        hasMore,
        nextCursor: baseResponse[truncatedOrders.length]?.submissionIndex,
      },
      orders: truncatedOrders,
    };
  }

  async getPaginatedSubaccountSettlementEvents(
    params: GetIndexerSubaccountSettlementEventsParams,
  ): Promise<GetIndexerSubaccountSettlementEventsResponse> {
    const {
      startCursor,
      maxTimestampInclusive,
      limit: requestedLimit,
      subaccountName,
      subaccountOwner,
    } = params;

    // Each settlement has a quote & perp balance change, so 2 events per settlement tx
    const limit = requestedLimit + 1;
    const baseResponse = await this.getEvents({
      startCursor,
      maxTimestampInclusive,
      eventTypes: ['settle_pnl'],
      limit: {
        type: 'txs',
        value: limit,
      },
      subaccounts: [{ subaccountName, subaccountOwner }],
    });

    const events = baseResponse
      .map((event): IndexerSettlementEvent | undefined => {
        if (event.state.market.productId === QUOTE_PRODUCT_ID) {
          return;
        }
        if (event.state.type !== ProductEngineType.PERP) {
          throw Error('Incorrect event state for settlement event');
        }

        return {
          timestamp: event.timestamp,
          submissionIndex: event.submissionIndex,
          snapshot: event.state,
          // Spot quote delta = -vQuote delta
          quoteDelta: event.state.preBalance.vQuoteBalance.minus(
            event.state.postBalance.vQuoteBalance,
          ),
          isolated: event.isolated,
          tx: event.tx,
          ...subaccountFromHex(event.subaccount),
        };
      })
      .filter((event): event is IndexerSettlementEvent => !!event);

    return this.getPaginationEventsResponse(events, requestedLimit);
  }

  /**
   * Retrieves a page of a subaccount's closed positions, most recently closed first.
   * Positions closed by the same transaction (ex. both legs of a spread liquidation) are
   * never split across pages, so a page can be longer than `limit`. When a page ends on such
   * a group, or takes all of a full fetch at the 500 cap, a second request checks whether older
   * positions exist.
   *
   * @param params
   */
  async getPaginatedSubaccountClosedPositions(
    params: GetIndexerPaginatedClosedPositionsParams,
  ): Promise<GetIndexerPaginatedClosedPositionsResponse> {
    const {
      startCursor,
      maxTimestampInclusive,
      limit: requestedLimit,
      subaccountName,
      subaccountOwner,
      productIds,
    } = params;

    const baseParams = {
      subaccount: { subaccountName, subaccountOwner },
      productIds,
      maxTimestampInclusive,
      open: false,
      orderByCloseId: true,
    };

    // Fetch 1 more than the requested limit (up to the cap) to detect a next page
    const fetchLimit = Math.min(requestedLimit + 1, MAX_POSITIONS_LIMIT);
    const { positions } = await this.getPositions({
      ...baseParams,
      startCursor,
      limit: fetchLimit,
    });

    // Never cut inside a group of positions closed by the same tx, or the next page skips the rest
    let cutoff = Math.min(requestedLimit, positions.length);
    while (
      cutoff > 0 &&
      cutoff < positions.length &&
      positions[cutoff].closeId === positions[cutoff - 1].closeId
    ) {
      cutoff++;
    }
    const truncatedPositions = positions.slice(0, cutoff);
    const lastPosition = truncatedPositions[cutoff - 1];
    // The cursor is an inclusive max `closeId`, so step past the last returned position
    const nextCursor = lastPosition
      ? toIntegerString(toBigNumber(lastPosition.closeId).minus(1))
      : undefined;
    let hasMore = lastPosition != null && cutoff < positions.length;

    // A full fetch can be cut whole: the server appends the last tx's group or clamps the limit
    if (!hasMore && positions.length >= fetchLimit && nextCursor) {
      const { positions: olderPositions } = await this.getPositions({
        ...baseParams,
        startCursor: nextCursor,
        limit: 1,
      });
      hasMore = olderPositions.length > 0;
    }

    return {
      positions: truncatedPositions,
      meta: {
        hasMore,
        nextCursor: hasMore ? nextCursor : undefined,
      },
    };
  }

  async getPaginatedSubaccountLiquidationEvents(
    params: GetIndexerSubaccountLiquidationEventsParams,
  ): Promise<GetIndexerSubaccountLiquidationEventsResponse> {
    const {
      startCursor,
      maxTimestampInclusive,
      limit: requestedLimit,
      subaccountName,
      subaccountOwner,
      productIds,
    } = params;

    // There is 1 event emitted per product, including quote
    // However, if the balance change is 0, then the liquidation did not touch the product
    // A tx operates on a given health group, so only a spot & its associated perp can be actually liquidated within a single tx
    // with an associated quote balance change
    const limit = requestedLimit + 1;
    const baseResponse = await this.getEvents({
      startCursor,
      maxTimestampInclusive,
      eventTypes: ['liquidate_subaccount'],
      limit: {
        type: 'txs',
        value: limit,
      },
      subaccounts: [{ subaccountName, subaccountOwner }],
      productIds,
    });

    // Now aggregate results by the submission index, use map to maintain insertion order
    const eventsBySubmissionIdx = new Map<
      string,
      Partial<IndexerLiquidationEvent>
    >();

    const productIdsSet = productIds ? new Set(productIds) : undefined;
    baseResponse.forEach((event) => {
      // even though we're querying for a specific set of product IDs
      // backend will have events that are associated with every product
      // because they generate a single event per product for each liquidation
      // as a result, we need to filter out events that are not relevant to the requested product IDs
      if (
        productIdsSet &&
        !isLiquidationOfProducts(
          (event.tx as NadoLiquidateSubaccountTx).liquidate_subaccount,
          productIdsSet,
        )
      ) {
        return;
      }

      const mappedEvent = (() => {
        const existingEvent = eventsBySubmissionIdx.get(event.submissionIndex);
        if (existingEvent) {
          return existingEvent;
        }

        const newEvent: Partial<IndexerLiquidationEvent> = {
          perp: undefined,
          spot: undefined,
          quote: undefined,
          timestamp: event.timestamp,
          submissionIndex: event.submissionIndex,
        };

        return newEvent;
      })();

      // The original balance is the negated delta
      const balanceDelta = event.state.postBalance.amount.minus(
        event.state.preBalance.amount,
      );

      // Event without balance change - not part of this liq
      // However, we could have zero balance changes for the quote product if this was a partial liquidation
      if (
        balanceDelta.isZero() &&
        event.state.market.productId !== QUOTE_PRODUCT_ID
      ) {
        return;
      }

      if (event.state.type === ProductEngineType.PERP) {
        mappedEvent.perp = {
          amountLiquidated: balanceDelta.negated(),
          // This cast is safe because we're checking for event.state.type
          indexerEvent:
            event as IndexerEventWithTx<IndexerEventPerpStateSnapshot>,
        };
      } else if (event.state.market.productId === QUOTE_PRODUCT_ID) {
        mappedEvent.quote = {
          balanceDelta,
          indexerEvent:
            event as IndexerEventWithTx<IndexerEventSpotStateSnapshot>,
        };
      } else {
        mappedEvent.spot = {
          amountLiquidated: balanceDelta.negated(),
          indexerEvent:
            event as IndexerEventWithTx<IndexerEventSpotStateSnapshot>,
        };
      }

      eventsBySubmissionIdx.set(event.submissionIndex, mappedEvent);
    });

    // Force cast to get rid of the `Partial`
    const events = Array.from(
      eventsBySubmissionIdx.values(),
    ) as IndexerLiquidationEvent[];
    return this.getPaginationEventsResponse(events, requestedLimit);
  }

  /**
   * Get all interest funding payments for a given subaccount with the standard pagination response
   * This is a simple wrapper over the underlying `getInterestFundingPayments` function. Very little
   * additional processing is needed because the endpoint is well structured for pagination
   *
   * @param params
   */
  async getPaginatedSubaccountInterestFundingPayments(
    params: GetIndexerSubaccountInterestFundingPaymentsParams,
  ): Promise<GetIndexerPaginatedInterestFundingPaymentsResponse> {
    const {
      limit,
      productIds,
      startCursor,
      maxTimestampInclusive,
      subaccountName,
      subaccountOwner,
    } = params;
    const baseResponse = await this.getInterestFundingPayments({
      limit,
      productIds,
      startCursor,
      maxTimestampInclusive,
      subaccount: {
        subaccountName,
        subaccountOwner,
      },
    });

    return {
      ...baseResponse,
      meta: {
        hasMore: baseResponse.nextCursor != null,
        nextCursor: baseResponse.nextCursor ?? undefined,
      },
    };
  }

  /**
   * Paginated leaderboard query that paginates on rank number.
   *
   * @param params
   */
  async getPaginatedLeaderboard(
    params: GetIndexerPaginatedLeaderboardParams,
  ): Promise<GetIndexerPaginatedLeaderboardResponse> {
    const requestedLimit = params.limit;

    const baseResponse = await this.getLeaderboard({
      contestId: params.contestId,
      rankType: params.rankType,
      // Query for 1 more result for proper pagination
      limit: requestedLimit + 1,
      // Start cursor is the next rank number
      startCursor: params.startCursor,
    });

    const overflowParticipant = baseResponse.participants[requestedLimit];
    let nextCursor: BigNumber | undefined;
    if (overflowParticipant) {
      // If rankType specified, use it directly. Otherwise it's a single-track
      // contest so grab the rank from the only track present.
      const trackData = (
        params.rankType
          ? overflowParticipant.tracks[params.rankType]
          : Object.values(overflowParticipant.tracks)[0]
      )!;
      nextCursor = trackData.rank;
    }

    return {
      ...baseResponse,
      // Truncate the response to the requested limit
      participants: baseResponse.participants.slice(0, requestedLimit),
      meta: {
        hasMore: baseResponse.participants.length > requestedLimit,
        nextCursor:
          nextCursor !== undefined ? toIntegerString(nextCursor) : undefined,
      },
    };
  }

  /**
   * A util function to generate the standard pagination response for events
   * @param events
   * @param requestedLimit given by consumers of the SDK
   * @private
   */
  private getPaginationEventsResponse<T extends BaseIndexerPaginatedEvent>(
    events: T[],
    requestedLimit: number,
  ): PaginatedIndexerEventsResponse<T> {
    // The cursor is a submission index, so the next page restarts at the first event of that tx.
    // Never cut inside a tx (ex. a settlement of several perps), or its first events repeat on
    // every following page.
    let cutoff = Math.min(requestedLimit, events.length);
    while (
      cutoff > 0 &&
      cutoff < events.length &&
      events[cutoff].submissionIndex === events[cutoff - 1].submissionIndex
    ) {
      cutoff++;
    }
    const truncatedEvents = events.slice(0, cutoff);
    const hasMore = events.length > truncatedEvents.length;

    return {
      events: truncatedEvents,
      meta: {
        hasMore,
        // We want the NEXT available cursor, so we use the first event after the truncation cutoff
        // If len(events) === len(truncatedEvents), there are no more entries and this is undefined
        nextCursor: events[truncatedEvents.length]?.submissionIndex,
      },
    };
  }
}
