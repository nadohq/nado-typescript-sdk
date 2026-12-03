import {
  MobileFeedTrade,
  MobileSocialFeedCandle,
  MobileSocialFeedCommentPreview,
  MobileSocialFeedHistoryMetrics,
  MobileSocialFeedItem,
  MobileSocialFeedItemPatch,
  MobileSocialFeedPositionAction,
  MobileSocialFeedPositionCard,
  MobileSocialFeedPositionChart,
  MobileSocialFeedPositionHistory,
  MobileSocialFeedPositionHistoryCard,
  MobileSocialFeedPositionPatch,
  MobileSocialFeedPublishablePosition,
  MobileSocialFeedReply,
  MobileSocialFeedThreadGroup,
  MobileSocialFeedTradeRow,
} from '@nadohq/mobile-client';
import { toBigNumber } from '@nadohq/shared';
import BigNumber from 'bignumber.js';
import { toDisplayAmount, toDisplayPrice } from './conversions';
import {
  WithDisplaySpaceExchangeRates,
  getDisplaySpaceExchangeRate,
} from './shared';

function mapArrayPreservingRef<T>(items: T[], mapper: (item: T) => T): T[] {
  let changed = false;
  const mapped = items.map((item) => {
    const next = mapper(item);
    if (next !== item) {
      changed = true;
    }
    return next;
  });
  return changed ? mapped : items;
}

function mapHistoryMetricsToDisplay(
  rawMetrics: MobileSocialFeedHistoryMetrics,
  exchangeRate: BigNumber,
): MobileSocialFeedHistoryMetrics {
  const next: MobileSocialFeedHistoryMetrics = {
    ...rawMetrics,
    estimatedLiquidationPrice: toDisplayPrice(
      rawMetrics.estimatedLiquidationPrice,
      exchangeRate,
    ),
  };
  // Preserve omitted vs explicit null on older server patches
  if (rawMetrics.averageExitPrice != null) {
    next.averageExitPrice = toDisplayPrice(
      rawMetrics.averageExitPrice,
      exchangeRate,
    );
  }
  return next;
}

function mapCommentPreviewToDisplay(
  rawPreview: MobileSocialFeedCommentPreview,
  marketsData: WithDisplaySpaceExchangeRates,
): MobileSocialFeedCommentPreview {
  const mappedItems = mapArrayPreservingRef(rawPreview.items, (reply) =>
    mapMobileSocialFeedReplyToDisplay(reply, marketsData),
  );
  if (mappedItems === rawPreview.items) {
    return rawPreview;
  }
  return {
    ...rawPreview,
    items: mappedItems,
  };
}

/**
 * Converts a legacy mobile feed trade into display space.
 *
 * @param rawTrade - Raw mobile feed trade.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Mobile feed trade in display space.
 */
export function mapMobileFeedTradeToDisplay(
  rawTrade: MobileFeedTrade,
  marketsData: WithDisplaySpaceExchangeRates,
): MobileFeedTrade {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawTrade.productId,
    marketsData,
  );
  if (!exchangeRate) return rawTrade;
  return {
    ...rawTrade,
    // MobileFeedTrade fields are typed as `number`, so round-trip through BigNumber for scaling
    quantity: toDisplayAmount(
      toBigNumber(rawTrade.quantity),
      exchangeRate,
    ).toNumber(),
    averagePrice: toDisplayPrice(
      toBigNumber(rawTrade.averagePrice),
      exchangeRate,
    ).toNumber(),
  };
}

/**
 * Converts a social feed position patch into display space using the caller-provided
 * `productId` (patches identify positions by `positionId` only).
 *
 * @param rawPatch - Raw social feed position patch.
 * @param marketsData - Container holding display-space exchange rates.
 * @param productId - Product ID of the patched position.
 * @returns Position patch in display space.
 */
export function mapMobileSocialFeedPositionPatchToDisplay<
  T extends MobileSocialFeedPositionPatch,
>(
  rawPatch: T,
  marketsData: WithDisplaySpaceExchangeRates,
  productId: number,
): T {
  const exchangeRate = getDisplaySpaceExchangeRate(productId, marketsData);
  if (!exchangeRate) return rawPatch;

  const next: T = {
    ...rawPatch,
    entryPrice: toDisplayPrice(rawPatch.entryPrice, exchangeRate),
    quantity: toDisplayAmount(rawPatch.quantity, exchangeRate),
  };
  if (rawPatch.currentPosition !== undefined) {
    next.currentPosition = mapHistoryMetricsToDisplay(
      rawPatch.currentPosition,
      exchangeRate,
    );
  }
  return next;
}

/**
 * Converts a social feed position card into display space.
 *
 * @param rawCard - Raw social feed position card.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Position card in display space.
 */
export function mapMobileSocialFeedPositionCardToDisplay<
  T extends MobileSocialFeedPositionCard,
>(rawCard: T, marketsData: WithDisplaySpaceExchangeRates): T {
  return mapMobileSocialFeedPositionPatchToDisplay(
    rawCard,
    marketsData,
    rawCard.productId,
  );
}

/**
 * Converts a social feed position history card (including top-level exit and
 * estimated liquidation prices) into display space.
 *
 * @param rawCard - Raw position history card.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Position history card in display space.
 */
export function mapMobileSocialFeedPositionHistoryCardToDisplay(
  rawCard: MobileSocialFeedPositionHistoryCard,
  marketsData: WithDisplaySpaceExchangeRates,
): MobileSocialFeedPositionHistoryCard {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawCard.productId,
    marketsData,
  );
  if (!exchangeRate) return rawCard;

  return {
    ...mapMobileSocialFeedPositionCardToDisplay(rawCard, marketsData),
    averageExitPrice: toDisplayPrice(rawCard.averageExitPrice, exchangeRate),
    estimatedLiquidationPrice: toDisplayPrice(
      rawCard.estimatedLiquidationPrice,
      exchangeRate,
    ),
  };
}

/**
 * Converts a social feed trade row (size-change or liquidation) into display space.
 *
 * @param rawRow - Raw social feed trade row.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Trade row in display space.
 */
export function mapMobileSocialFeedTradeRowToDisplay(
  rawRow: MobileSocialFeedTradeRow,
  marketsData: WithDisplaySpaceExchangeRates,
): MobileSocialFeedTradeRow {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawRow.market.productId,
    marketsData,
  );
  if (!exchangeRate) return rawRow;

  const base = {
    quantity: toDisplayAmount(rawRow.quantity, exchangeRate),
    averagePrice: toDisplayPrice(rawRow.averagePrice, exchangeRate),
  };

  if (rawRow.action === 'liquidated') {
    return {
      ...rawRow,
      ...base,
      entryPrice: toDisplayPrice(rawRow.entryPrice, exchangeRate),
      liquidationOraclePrice: toDisplayPrice(
        rawRow.liquidationOraclePrice,
        exchangeRate,
      ),
      liquidationExecutionPrice: toDisplayPrice(
        rawRow.liquidationExecutionPrice,
        exchangeRate,
      ),
    };
  }

  return {
    ...rawRow,
    ...base,
  };
}

/**
 * Converts a social feed reply (and its optional attached position) into display space.
 *
 * @param rawReply - Raw social feed reply.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Reply in display space.
 */
export function mapMobileSocialFeedReplyToDisplay<
  T extends MobileSocialFeedReply,
>(rawReply: T, marketsData: WithDisplaySpaceExchangeRates): T {
  if (!rawReply.attachedPosition) return rawReply;

  const mappedAttached = mapMobileSocialFeedPositionCardToDisplay(
    rawReply.attachedPosition,
    marketsData,
  );
  if (mappedAttached === rawReply.attachedPosition) {
    return rawReply;
  }

  return {
    ...rawReply,
    attachedPosition: mappedAttached,
  };
}

/**
 * Converts a social feed comment thread group (top-level reply or tip and all
 * nested replies) into display space.
 *
 * @param rawGroup - Raw comment thread group.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Comment thread group in display space.
 */
export function mapMobileSocialFeedThreadGroupToDisplay<
  T extends MobileSocialFeedThreadGroup,
>(rawGroup: T, marketsData: WithDisplaySpaceExchangeRates): T {
  const mappedReplies = mapArrayPreservingRef(rawGroup.replies, (reply) =>
    mapMobileSocialFeedReplyToDisplay(reply, marketsData),
  );

  if (rawGroup.kind === 'reply') {
    const mappedReply = mapMobileSocialFeedReplyToDisplay(
      rawGroup,
      marketsData,
    );
    if (mappedReply === rawGroup && mappedReplies === rawGroup.replies) {
      return rawGroup;
    }
    return {
      ...mappedReply,
      replies: mappedReplies,
    } as T;
  }

  // The tip itself carries its preview replies, so map it as an item too
  const mappedTip = mapMobileSocialFeedItemToDisplay(rawGroup, marketsData);
  if (mappedTip === rawGroup && mappedReplies === rawGroup.replies) {
    return rawGroup;
  }
  return {
    ...mappedTip,
    replies: mappedReplies,
  };
}

/**
 * Converts any social feed item (`trade_card`, `post`, `trade_row`, `reply`, `tip`)
 * and its nested position/reply attachments into display space.
 *
 * @param rawItem - Raw social feed item.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Social feed item in display space.
 */
export function mapMobileSocialFeedItemToDisplay<
  T extends MobileSocialFeedItem,
>(rawItem: T, marketsData: WithDisplaySpaceExchangeRates): T {
  switch (rawItem.kind) {
    case 'trade_card':
    case 'post': {
      const mappedPosition = mapMobileSocialFeedPositionCardToDisplay(
        rawItem.position,
        marketsData,
      );
      const mappedPreview = mapCommentPreviewToDisplay(
        rawItem.commentPreview,
        marketsData,
      );
      if (
        mappedPosition === rawItem.position &&
        mappedPreview === rawItem.commentPreview
      ) {
        return rawItem;
      }
      return {
        ...rawItem,
        position: mappedPosition,
        commentPreview: mappedPreview,
      };
    }
    case 'trade_row':
      return mapMobileSocialFeedTradeRowToDisplay(rawItem, marketsData) as T;
    case 'reply':
      return mapMobileSocialFeedReplyToDisplay(rawItem, marketsData) as T;
    case 'tip': {
      const mappedPreview = mapCommentPreviewToDisplay(
        rawItem.commentPreview,
        marketsData,
      );
      if (mappedPreview === rawItem.commentPreview) {
        return rawItem;
      }
      return {
        ...rawItem,
        commentPreview: mappedPreview,
      };
    }
  }
}

/**
 * Converts a social feed item patch into display space, preserving omitted keys
 * versus explicit `null` clears. `attachedPosition` is scaled using its own
 * `productId`; trade-row fields use the caller-supplied `productId`.
 *
 * @param rawPatch - Raw social feed item patch.
 * @param marketsData - Container holding display-space exchange rates.
 * @param productId - Product ID of the patched item, or undefined if not product-scoped.
 * @returns Item patch in display space.
 */
export function mapMobileSocialFeedItemPatchToDisplay(
  rawPatch: MobileSocialFeedItemPatch,
  marketsData: WithDisplaySpaceExchangeRates,
  productId: number | undefined,
): MobileSocialFeedItemPatch {
  const exchangeRate = getDisplaySpaceExchangeRate(productId, marketsData);
  const mappedAttached =
    rawPatch.attachedPosition != null
      ? mapMobileSocialFeedPositionCardToDisplay(
          rawPatch.attachedPosition,
          marketsData,
        )
      : rawPatch.attachedPosition;

  const hasAttachedChange = mappedAttached !== rawPatch.attachedPosition;
  const hasScaledFields =
    exchangeRate != null &&
    (rawPatch.quantity != null ||
      rawPatch.averagePrice != null ||
      rawPatch.entryPrice != null ||
      rawPatch.liquidationOraclePrice != null ||
      rawPatch.liquidationExecutionPrice != null);

  if (!hasAttachedChange && !hasScaledFields) {
    return rawPatch;
  }

  const next: MobileSocialFeedItemPatch = { ...rawPatch };
  if (hasAttachedChange) {
    next.attachedPosition = mappedAttached;
  }
  if (exchangeRate) {
    if (rawPatch.quantity != null) {
      next.quantity = toDisplayAmount(rawPatch.quantity, exchangeRate);
    }
    if (rawPatch.averagePrice != null) {
      next.averagePrice = toDisplayPrice(rawPatch.averagePrice, exchangeRate);
    }
    if (rawPatch.entryPrice != null) {
      next.entryPrice = toDisplayPrice(rawPatch.entryPrice, exchangeRate);
    }
    if (rawPatch.liquidationOraclePrice != null) {
      next.liquidationOraclePrice = toDisplayPrice(
        rawPatch.liquidationOraclePrice,
        exchangeRate,
      );
    }
    if (rawPatch.liquidationExecutionPrice != null) {
      next.liquidationExecutionPrice = toDisplayPrice(
        rawPatch.liquidationExecutionPrice,
        exchangeRate,
      );
    }
  }

  return next;
}

/**
 * Converts a historical position action into display space.
 *
 * @param rawAction - Raw social feed position action.
 * @param marketsData - Container holding display-space exchange rates.
 * @param productId - Product ID of the owning position.
 * @returns Position action in display space.
 */
export function mapMobileSocialFeedPositionActionToDisplay(
  rawAction: MobileSocialFeedPositionAction,
  marketsData: WithDisplaySpaceExchangeRates,
  productId: number,
): MobileSocialFeedPositionAction {
  const exchangeRate = getDisplaySpaceExchangeRate(productId, marketsData);
  if (!exchangeRate) return rawAction;

  return {
    ...rawAction,
    quantityBefore: toDisplayAmount(rawAction.quantityBefore, exchangeRate),
    quantityAfter: toDisplayAmount(rawAction.quantityAfter, exchangeRate),
    executedQuantity: toDisplayAmount(rawAction.executedQuantity, exchangeRate),
    averagePrice: toDisplayPrice(rawAction.averagePrice, exchangeRate),
    entryPriceBefore: toDisplayPrice(rawAction.entryPriceBefore, exchangeRate),
    liquidationOraclePrice: toDisplayPrice(
      rawAction.liquidationOraclePrice,
      exchangeRate,
    ),
  };
}

/**
 * Converts a full social feed position history response (position card, actions,
 * and timeline takes) into display space.
 *
 * @param rawHistory - Raw position history response.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Position history in display space.
 */
export function mapMobileSocialFeedPositionHistoryToDisplay(
  rawHistory: MobileSocialFeedPositionHistory,
  marketsData: WithDisplaySpaceExchangeRates,
): MobileSocialFeedPositionHistory {
  const { productId } = rawHistory.position;
  const mappedPosition = mapMobileSocialFeedPositionHistoryCardToDisplay(
    rawHistory.position,
    marketsData,
  );
  const mappedTimeline = mapArrayPreservingRef(rawHistory.timeline, (entry) => {
    switch (entry.kind) {
      case 'action': {
        const mappedAction = mapMobileSocialFeedPositionActionToDisplay(
          entry.action,
          marketsData,
          productId,
        );
        const mappedTake = entry.relatedTake
          ? mapMobileSocialFeedItemToDisplay(entry.relatedTake, marketsData)
          : null;
        if (mappedAction === entry.action && mappedTake === entry.relatedTake) {
          return entry;
        }
        return {
          ...entry,
          action: mappedAction,
          relatedTake: mappedTake,
        };
      }
      case 'take': {
        const mappedItem = mapMobileSocialFeedItemToDisplay(
          entry.item,
          marketsData,
        );
        if (mappedItem === entry.item) {
          return entry;
        }
        return {
          ...entry,
          item: mappedItem,
        };
      }
    }
  });

  if (
    mappedPosition === rawHistory.position &&
    mappedTimeline === rawHistory.timeline
  ) {
    return rawHistory;
  }

  return {
    ...rawHistory,
    position: mappedPosition,
    timeline: mappedTimeline,
  };
}

function mapSocialFeedCandleToDisplay(
  rawCandle: MobileSocialFeedCandle,
  exchangeRate: BigNumber,
): MobileSocialFeedCandle {
  return {
    ...rawCandle,
    open: toDisplayPrice(rawCandle.open, exchangeRate),
    high: toDisplayPrice(rawCandle.high, exchangeRate),
    low: toDisplayPrice(rawCandle.low, exchangeRate),
    close: toDisplayPrice(rawCandle.close, exchangeRate),
    volume: toDisplayAmount(rawCandle.volume, exchangeRate),
  };
}

/**
 * Converts a social feed position chart (candles, action markers, and estimated
 * liquidation line) into display space.
 *
 * @param rawChart - Raw position chart response.
 * @param marketsData - Container holding display-space exchange rates.
 * @param productId - Product ID of the charted position.
 * @returns Position chart in display space.
 */
export function mapMobileSocialFeedPositionChartToDisplay(
  rawChart: MobileSocialFeedPositionChart,
  marketsData: WithDisplaySpaceExchangeRates,
  productId: number,
): MobileSocialFeedPositionChart {
  const exchangeRate = getDisplaySpaceExchangeRate(productId, marketsData);
  if (!exchangeRate) return rawChart;

  return {
    ...rawChart,
    candles: rawChart.candles.map((candle) =>
      mapSocialFeedCandleToDisplay(candle, exchangeRate),
    ),
    actionMarkers: rawChart.actionMarkers.map((marker) => ({
      ...marker,
      price: toDisplayPrice(marker.price, exchangeRate),
    })),
    estimatedLiquidationLine: rawChart.estimatedLiquidationLine
      ? {
          ...rawChart.estimatedLiquidationLine,
          price: toDisplayPrice(
            rawChart.estimatedLiquidationLine.price,
            exchangeRate,
          ),
        }
      : null,
  };
}

/**
 * Converts a publishable position candidate into display space.
 *
 * @param rawPublishable - Raw publishable position candidate.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Publishable position candidate in display space.
 */
export function mapMobileSocialFeedPublishablePositionToDisplay(
  rawPublishable: MobileSocialFeedPublishablePosition,
  marketsData: WithDisplaySpaceExchangeRates,
): MobileSocialFeedPublishablePosition {
  const mappedPosition = mapMobileSocialFeedPositionCardToDisplay(
    rawPublishable.position,
    marketsData,
  );
  if (mappedPosition === rawPublishable.position) {
    return rawPublishable;
  }
  return {
    ...rawPublishable,
    position: mappedPosition,
  };
}
