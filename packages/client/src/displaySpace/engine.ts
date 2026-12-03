import {
  EMPTY_ASK_PRICE,
  EMPTY_BID_PRICE,
  EngineMarketPrice,
  EngineOrder,
  EnginePriceTickLiquidity,
  EngineServerAllBboEntry,
  EngineServerPriceTickLiquidity,
  EngineServerSubscriptionAllBboEvent,
  EngineServerSubscriptionBestBidOfferEvent,
  EngineServerSubscriptionBookDepthEvent,
  EngineServerSubscriptionEvent,
  EngineServerSubscriptionFillEvent,
  EngineServerSubscriptionFundingPaymentEvent,
  EngineServerSubscriptionLatestCandlestickEvent,
  EngineServerSubscriptionLiquidationEvent,
  EngineServerSubscriptionOrderUpdateEvent,
  EngineServerSubscriptionPositionChangeEvent,
  EngineServerSubscriptionTradeEvent,
  EngineSymbol,
  GetEngineDynamicFeeQuoteResponse,
  GetEngineMarketLiquidityResponse,
  GetEngineMaxWithdrawableResponse,
  GetEngineSubaccountSummaryResponse,
  NlpPool,
  SubaccountIsolatedPosition,
  SubaccountSummaryState,
} from '@nadohq/engine-client';
import {
  BigNumbers,
  PerpBalanceWithProduct,
  ProductEngineType,
  removeDecimals,
  SpotBalanceWithProduct,
  toBigNumber,
} from '@nadohq/shared';
import { isTpSlMaxOrderSize } from '@nadohq/trigger-client';
import BigNumber from 'bignumber.js';
import {
  toDisplayAmount,
  toDisplayAmountIncrement,
  toDisplayPrice,
  toDisplayPriceIncrement,
} from './conversions';
import {
  getDisplaySpaceExchangeRate,
  WithDisplaySpaceExchangeRates,
} from './shared';
import {
  scaleAmountX18StringToDisplay,
  scaleOrderAmountX18StringToDisplay,
  scalePriceX18StringToDisplay,
} from './x18Strings';

/**
 * An engine symbol converted into display space while retaining its raw engine
 * increments for outbound order rounding and validation.
 */
export type DisplaySpaceEngineSymbol = EngineSymbol & {
  /** Unscaled engine price increment (decimal-adjusted). */
  rawPriceIncrement: BigNumber;
  /** Unscaled engine size increment (x18). */
  rawSizeIncrement: BigNumber;
};

function mapBalanceToDisplay<
  T extends SpotBalanceWithProduct | PerpBalanceWithProduct,
>(rawBalance: T, marketsData: WithDisplaySpaceExchangeRates): T {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawBalance.productId,
    marketsData,
  );
  if (!exchangeRate) return rawBalance;
  if (rawBalance.type === ProductEngineType.SPOT) {
    return {
      ...rawBalance,
      amount: toDisplayAmount(rawBalance.amount, exchangeRate),
      oraclePrice: toDisplayPrice(rawBalance.oraclePrice, exchangeRate),
      totalDeposited: toDisplayAmount(rawBalance.totalDeposited, exchangeRate),
      totalBorrowed: toDisplayAmount(rawBalance.totalBorrowed, exchangeRate),
    };
  }
  return {
    ...rawBalance,
    amount: toDisplayAmount(rawBalance.amount, exchangeRate),
    oraclePrice: toDisplayPrice(rawBalance.oraclePrice, exchangeRate),
    openInterest: toDisplayAmount(rawBalance.openInterest, exchangeRate),
    cumulativeFundingLong: toDisplayPrice(
      rawBalance.cumulativeFundingLong,
      exchangeRate,
    ),
    cumulativeFundingShort: toDisplayPrice(
      rawBalance.cumulativeFundingShort,
      exchangeRate,
    ),
  };
}

function mapSummaryStateToDisplay<T extends SubaccountSummaryState>(
  rawState: T,
  marketsData: WithDisplaySpaceExchangeRates,
): T {
  return {
    ...rawState,
    balances: rawState.balances.map((rawBalance) =>
      mapBalanceToDisplay(rawBalance, marketsData),
    ),
  };
}

/**
 * Converts an engine subaccount summary (and optional `preState`) into display space.
 *
 * @param rawSummary - Raw engine subaccount summary response.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Subaccount summary in display space.
 */
export function mapEngineSubaccountSummaryToDisplay(
  rawSummary: GetEngineSubaccountSummaryResponse,
  marketsData: WithDisplaySpaceExchangeRates,
): GetEngineSubaccountSummaryResponse {
  return {
    ...mapSummaryStateToDisplay(rawSummary, marketsData),
    preState: rawSummary.preState
      ? mapSummaryStateToDisplay(rawSummary.preState, marketsData)
      : undefined,
  };
}

/**
 * Converts an isolated subaccount position's base and quote balances into display space.
 *
 * @param rawPosition - Raw engine isolated position.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Isolated position in display space.
 */
export function mapSubaccountIsolatedPositionToDisplay<
  T extends SubaccountIsolatedPosition,
>(rawPosition: T, marketsData: WithDisplaySpaceExchangeRates): T {
  return {
    ...rawPosition,
    baseBalance: mapBalanceToDisplay(rawPosition.baseBalance, marketsData),
    quoteBalance: mapBalanceToDisplay(rawPosition.quoteBalance, marketsData),
  };
}

/**
 * Converts an open engine order into display space while preserving the 1e27
 * "close entire position" TP/SL marker and keeping `totalAmount - unfilledAmount`
 * equal to the display-space filled quantity.
 *
 * @param rawOrder - Raw engine order.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Engine order in display space.
 */
export function mapEngineOrderToDisplay(
  rawOrder: EngineOrder,
  marketsData: WithDisplaySpaceExchangeRates,
): EngineOrder {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawOrder.productId,
    marketsData,
  );
  if (!exchangeRate) return rawOrder;

  const isEntirePositionOrder = isTpSlMaxOrderSize(
    removeDecimals(rawOrder.totalAmount),
  );
  const rawFilled = rawOrder.totalAmount.minus(rawOrder.unfilledAmount);

  return {
    ...rawOrder,
    price: toDisplayPrice(rawOrder.price, exchangeRate),
    totalAmount: isEntirePositionOrder
      ? rawOrder.totalAmount
      : toDisplayAmount(rawOrder.totalAmount, exchangeRate),
    // 1e27 is a dimensionless "close entire position" marker, so keep totalAmount
    // untouched and only scale the filled delta so `totalAmount - unfilledAmount`
    // stays in display space
    unfilledAmount: isEntirePositionOrder
      ? rawOrder.totalAmount.minus(toDisplayAmount(rawFilled, exchangeRate))
      : toDisplayAmount(rawOrder.unfilledAmount, exchangeRate),
  };
}

/**
 * Converts bid/ask prices on an {@link EngineMarketPrice} (or superset such as
 * `EngineBboHistorySample`) into display space, leaving empty-book placeholders
 * (`0` / `MAX_I128`) untouched.
 *
 * @param rawMarketPrice - Raw engine market price or BBO history sample.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Market price in display space.
 */
export function mapEngineMarketPriceToDisplay<T extends EngineMarketPrice>(
  rawMarketPrice: T,
  marketsData: WithDisplaySpaceExchangeRates,
): T {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawMarketPrice.productId,
    marketsData,
  );
  if (!exchangeRate) return rawMarketPrice;

  return {
    ...rawMarketPrice,
    bid: EMPTY_BID_PRICE.eq(rawMarketPrice.bid)
      ? rawMarketPrice.bid
      : toDisplayPrice(rawMarketPrice.bid, exchangeRate),
    ask: EMPTY_ASK_PRICE.eq(rawMarketPrice.ask)
      ? rawMarketPrice.ask
      : toDisplayPrice(rawMarketPrice.ask, exchangeRate),
  };
}

/**
 * Converts a single orderbook price tick into display space.
 *
 * @param rawTick - Raw price/liquidity tick.
 * @param marketsData - Container holding display-space exchange rates.
 * @param productId - Product ID for the tick's market.
 * @returns Tick in display space.
 */
export function mapEnginePriceTickLiquidityToDisplay(
  rawTick: EnginePriceTickLiquidity,
  marketsData: WithDisplaySpaceExchangeRates,
  productId: number,
): EnginePriceTickLiquidity {
  const exchangeRate = getDisplaySpaceExchangeRate(productId, marketsData);
  if (!exchangeRate) return rawTick;

  return {
    ...rawTick,
    price: toDisplayPrice(rawTick.price, exchangeRate),
    liquidity: toDisplayAmount(rawTick.liquidity, exchangeRate),
  };
}

/**
 * Converts an engine market liquidity snapshot (`bids` and `asks`) into display space.
 *
 * @param rawLiquidity - Raw engine market liquidity response.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Market liquidity snapshot in display space.
 */
export function mapEngineMarketLiquidityToDisplay(
  rawLiquidity: GetEngineMarketLiquidityResponse,
  marketsData: WithDisplaySpaceExchangeRates,
): GetEngineMarketLiquidityResponse {
  if (!getDisplaySpaceExchangeRate(rawLiquidity.productId, marketsData)) {
    return rawLiquidity;
  }

  return {
    ...rawLiquidity,
    bids: rawLiquidity.bids.map((rawTick) =>
      mapEnginePriceTickLiquidityToDisplay(
        rawTick,
        marketsData,
        rawLiquidity.productId,
      ),
    ),
    asks: rawLiquidity.asks.map((rawTick) =>
      mapEnginePriceTickLiquidityToDisplay(
        rawTick,
        marketsData,
        rawLiquidity.productId,
      ),
    ),
  };
}

/**
 * Converts an engine WebSocket `trade` subscription event into display space.
 *
 * @param rawEvent - Raw WebSocket trade event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Trade event with display-space price and quantities.
 */
export function mapEngineServerSubscriptionTradeEventToDisplay(
  rawEvent: EngineServerSubscriptionTradeEvent,
  marketsData: WithDisplaySpaceExchangeRates,
): EngineServerSubscriptionTradeEvent {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawEvent.product_id,
    marketsData,
  );
  if (!exchangeRate) return rawEvent;

  return {
    ...rawEvent,
    price: scalePriceX18StringToDisplay(rawEvent.price, exchangeRate),
    taker_qty: scaleAmountX18StringToDisplay(rawEvent.taker_qty, exchangeRate),
    maker_qty: scaleAmountX18StringToDisplay(rawEvent.maker_qty, exchangeRate),
  };
}

/**
 * Converts an engine WebSocket `latest_candlestick` subscription event into display space.
 *
 * @param rawEvent - Raw WebSocket latest-candlestick event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Candlestick event with display-space OHLC prices and volume.
 */
export function mapEngineServerSubscriptionLatestCandlestickEventToDisplay(
  rawEvent: EngineServerSubscriptionLatestCandlestickEvent,
  marketsData: WithDisplaySpaceExchangeRates,
): EngineServerSubscriptionLatestCandlestickEvent {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawEvent.product_id,
    marketsData,
  );
  if (!exchangeRate) return rawEvent;

  return {
    ...rawEvent,
    open_x18: scalePriceX18StringToDisplay(rawEvent.open_x18, exchangeRate),
    high_x18: scalePriceX18StringToDisplay(rawEvent.high_x18, exchangeRate),
    low_x18: scalePriceX18StringToDisplay(rawEvent.low_x18, exchangeRate),
    close_x18: scalePriceX18StringToDisplay(rawEvent.close_x18, exchangeRate),
    volume: scaleAmountX18StringToDisplay(rawEvent.volume, exchangeRate),
  };
}

/**
 * Converts an engine symbol into display space, retaining `rawPriceIncrement`
 * and `rawSizeIncrement`. Quote-denominated `minSize` and `maxOpenInterest` stay raw.
 *
 * @param rawSymbol - Raw engine symbol metadata.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Symbol with display-space increments and preserved raw increments.
 */
export function mapEngineSymbolToDisplay(
  rawSymbol: EngineSymbol,
  marketsData: WithDisplaySpaceExchangeRates,
): DisplaySpaceEngineSymbol {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawSymbol.productId,
    marketsData,
  );
  if (!exchangeRate) {
    return {
      ...rawSymbol,
      rawPriceIncrement: rawSymbol.priceIncrement,
      rawSizeIncrement: rawSymbol.sizeIncrement,
    };
  }

  return {
    ...rawSymbol,
    priceIncrement: toDisplayPriceIncrement(
      rawSymbol.priceIncrement,
      exchangeRate,
    ),
    sizeIncrement: toDisplayAmountIncrement(
      rawSymbol.sizeIncrement,
      exchangeRate,
    ),
    rawPriceIncrement: rawSymbol.priceIncrement,
    rawSizeIncrement: rawSymbol.sizeIncrement,
  };
}

/**
 * Converts an engine `getMaxWithdrawable` response into display space for a spot product.
 *
 * @param rawResponse - Raw max-withdrawable response.
 * @param marketsData - Container holding display-space exchange rates.
 * @param productId - Target product ID.
 * @returns Max-withdrawable response in display space.
 */
export function mapEngineMaxWithdrawableToDisplay(
  rawResponse: GetEngineMaxWithdrawableResponse,
  marketsData: WithDisplaySpaceExchangeRates,
  productId: number,
): GetEngineMaxWithdrawableResponse {
  const exchangeRate = getDisplaySpaceExchangeRate(productId, marketsData);
  if (!exchangeRate) return rawResponse;

  return {
    ...rawResponse,
    maxWithdrawable: toDisplayAmount(rawResponse.maxWithdrawable, exchangeRate),
    fee: toDisplayAmount(rawResponse.fee, exchangeRate),
  };
}

/**
 * Converts an engine dynamic withdrawal fee quote into display space for a spot product.
 * `pressure` is dimensionless and stays unscaled.
 *
 * @param rawQuote - Raw dynamic fee quote response.
 * @param marketsData - Container holding display-space exchange rates.
 * @param productId - Target spot product ID (or undefined for quote transfers).
 * @returns Dynamic fee quote in display space.
 */
export function mapEngineDynamicFeeQuoteToDisplay(
  rawQuote: GetEngineDynamicFeeQuoteResponse,
  marketsData: WithDisplaySpaceExchangeRates,
  productId: number | undefined,
): GetEngineDynamicFeeQuoteResponse {
  const exchangeRate = getDisplaySpaceExchangeRate(productId, marketsData);
  if (!exchangeRate) return rawQuote;

  return {
    ...rawQuote,
    requiredFee: toDisplayAmount(rawQuote.requiredFee, exchangeRate),
    feeCap: toDisplayAmount(rawQuote.feeCap, exchangeRate),
  };
}

/**
 * Converts an engine NLP pool's subaccount summary and open orders into display space.
 *
 * @param rawPool - Raw NLP pool info.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns NLP pool info in display space.
 */
export function mapEngineNlpPoolToDisplay(
  rawPool: NlpPool,
  marketsData: WithDisplaySpaceExchangeRates,
): NlpPool {
  return {
    ...rawPool,
    subaccountInfo: mapEngineSubaccountSummaryToDisplay(
      rawPool.subaccountInfo,
      marketsData,
    ),
    openOrders: rawPool.openOrders.map((order) =>
      mapEngineOrderToDisplay(order, marketsData),
    ),
  };
}

function scaleWsBidPriceX18(rawBid: string, exchangeRate: BigNumber): string {
  const bid = toBigNumber(rawBid);
  return BigNumbers.ZERO.eq(bid)
    ? rawBid
    : scalePriceX18StringToDisplay(bid, exchangeRate);
}

function scaleWsAskPriceX18(rawAsk: string, exchangeRate: BigNumber): string {
  const ask = toBigNumber(rawAsk);
  return BigNumbers.MAX_I128.eq(ask)
    ? rawAsk
    : scalePriceX18StringToDisplay(ask, exchangeRate);
}

function mapWsPriceTickToDisplay(
  [priceX18, liquidity]: EngineServerPriceTickLiquidity,
  exchangeRate: BigNumber,
): EngineServerPriceTickLiquidity {
  return [
    scalePriceX18StringToDisplay(priceX18, exchangeRate),
    scaleAmountX18StringToDisplay(liquidity, exchangeRate),
  ];
}

/**
 * Converts an engine WebSocket `best_bid_offer` subscription event into display space,
 * leaving empty-book placeholders (`0` / `MAX_I128`) untouched.
 *
 * @param rawEvent - Raw WebSocket best-bid-offer event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Best-bid-offer event in display space.
 */
export function mapEngineServerSubscriptionBestBidOfferEventToDisplay(
  rawEvent: EngineServerSubscriptionBestBidOfferEvent,
  marketsData: WithDisplaySpaceExchangeRates,
): EngineServerSubscriptionBestBidOfferEvent {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawEvent.product_id,
    marketsData,
  );
  if (!exchangeRate) return rawEvent;

  return {
    ...rawEvent,
    bid_price: scaleWsBidPriceX18(rawEvent.bid_price, exchangeRate),
    ask_price: scaleWsAskPriceX18(rawEvent.ask_price, exchangeRate),
    bid_qty: scaleAmountX18StringToDisplay(rawEvent.bid_qty, exchangeRate),
    ask_qty: scaleAmountX18StringToDisplay(rawEvent.ask_qty, exchangeRate),
  };
}

/**
 * Converts an engine WebSocket `book_depth` subscription event into display space.
 *
 * @param rawEvent - Raw WebSocket book-depth event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Book-depth event in display space.
 */
export function mapEngineServerSubscriptionBookDepthEventToDisplay(
  rawEvent: EngineServerSubscriptionBookDepthEvent,
  marketsData: WithDisplaySpaceExchangeRates,
): EngineServerSubscriptionBookDepthEvent {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawEvent.product_id,
    marketsData,
  );
  if (!exchangeRate) return rawEvent;

  return {
    ...rawEvent,
    bids: rawEvent.bids.map((tick) =>
      mapWsPriceTickToDisplay(tick, exchangeRate),
    ),
    asks: rawEvent.asks.map((tick) =>
      mapWsPriceTickToDisplay(tick, exchangeRate),
    ),
  };
}

/**
 * Converts an engine WebSocket `all_bbo` snapshot into display space per product ID,
 * leaving empty-book placeholders (`0` / `MAX_I128`) untouched.
 *
 * @param rawEvent - Raw WebSocket all-BBO snapshot event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns All-BBO event in display space.
 */
export function mapEngineServerSubscriptionAllBboEventToDisplay(
  rawEvent: EngineServerSubscriptionAllBboEvent,
  marketsData: WithDisplaySpaceExchangeRates,
): EngineServerSubscriptionAllBboEvent {
  let changed = false;
  const mappedBbos: Record<string, EngineServerAllBboEntry> = {};

  for (const [productIdKey, entry] of Object.entries(rawEvent.bbos)) {
    const exchangeRate = getDisplaySpaceExchangeRate(
      Number(productIdKey),
      marketsData,
    );
    if (!exchangeRate) {
      mappedBbos[productIdKey] = entry;
      continue;
    }

    const bid = scaleWsBidPriceX18(entry.bid, exchangeRate);
    const ask = scaleWsAskPriceX18(entry.ask, exchangeRate);
    if (bid === entry.bid && ask === entry.ask) {
      mappedBbos[productIdKey] = entry;
    } else {
      changed = true;
      mappedBbos[productIdKey] = { ...entry, bid, ask };
    }
  }

  return changed ? { ...rawEvent, bbos: mappedBbos } : rawEvent;
}

/**
 * Converts an engine WebSocket `fill` subscription event into display space while
 * preserving the 1e27 entire-position TP/SL marker on `original_qty` / `remaining_qty`.
 * Quote-denominated `fee` stays unscaled.
 *
 * @param rawEvent - Raw WebSocket fill event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Fill event in display space.
 */
export function mapEngineServerSubscriptionFillEventToDisplay(
  rawEvent: EngineServerSubscriptionFillEvent,
  marketsData: WithDisplaySpaceExchangeRates,
): EngineServerSubscriptionFillEvent {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawEvent.product_id,
    marketsData,
  );
  if (!exchangeRate) return rawEvent;

  const rawOriginal = toBigNumber(rawEvent.original_qty);
  const rawRemaining = toBigNumber(rawEvent.remaining_qty);
  const isEntirePositionOrder = isTpSlMaxOrderSize(removeDecimals(rawOriginal));
  const rawFilledTotal = rawOriginal.minus(rawRemaining);

  return {
    ...rawEvent,
    price: scalePriceX18StringToDisplay(rawEvent.price, exchangeRate),
    filled_qty: scaleAmountX18StringToDisplay(
      rawEvent.filled_qty,
      exchangeRate,
    ),
    original_qty: isEntirePositionOrder
      ? rawEvent.original_qty
      : scaleAmountX18StringToDisplay(rawOriginal, exchangeRate),
    remaining_qty: isEntirePositionOrder
      ? rawOriginal
          .minus(toDisplayAmount(rawFilledTotal, exchangeRate))
          .toFixed(0, BigNumber.ROUND_HALF_UP)
      : scaleAmountX18StringToDisplay(rawRemaining, exchangeRate),
  };
}

/**
 * Converts an engine WebSocket `position_change` subscription event into display space.
 * Quote-denominated `v_quote_amount` stays unscaled.
 *
 * @param rawEvent - Raw WebSocket position-change event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Position-change event in display space.
 */
export function mapEngineServerSubscriptionPositionChangeEventToDisplay(
  rawEvent: EngineServerSubscriptionPositionChangeEvent,
  marketsData: WithDisplaySpaceExchangeRates,
): EngineServerSubscriptionPositionChangeEvent {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawEvent.product_id,
    marketsData,
  );
  if (!exchangeRate) return rawEvent;

  return {
    ...rawEvent,
    amount: scaleAmountX18StringToDisplay(rawEvent.amount, exchangeRate),
  };
}

/**
 * Converts an engine WebSocket `order_update` subscription event into display space,
 * preserving the 1e27 entire-position TP/SL marker on `amount`.
 *
 * @param rawEvent - Raw WebSocket order-update event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Order-update event in display space.
 */
export function mapEngineServerSubscriptionOrderUpdateEventToDisplay(
  rawEvent: EngineServerSubscriptionOrderUpdateEvent,
  marketsData: WithDisplaySpaceExchangeRates,
): EngineServerSubscriptionOrderUpdateEvent {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawEvent.product_id,
    marketsData,
  );
  if (!exchangeRate) return rawEvent;

  return {
    ...rawEvent,
    amount: scaleOrderAmountX18StringToDisplay(rawEvent.amount, exchangeRate),
  };
}

/**
 * Converts an engine WebSocket `liquidation` subscription event into display space
 * using `rawEvent.product_id` (for spread liquidations, scales by the subscribed product).
 *
 * @param rawEvent - Raw WebSocket liquidation event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Liquidation event in display space.
 */
export function mapEngineServerSubscriptionLiquidationEventToDisplay(
  rawEvent: EngineServerSubscriptionLiquidationEvent,
  marketsData: WithDisplaySpaceExchangeRates,
): EngineServerSubscriptionLiquidationEvent {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawEvent.product_id,
    marketsData,
  );
  if (!exchangeRate) return rawEvent;

  return {
    ...rawEvent,
    amount: scaleAmountX18StringToDisplay(rawEvent.amount, exchangeRate),
    price: scalePriceX18StringToDisplay(rawEvent.price, exchangeRate),
  };
}

/**
 * Converts an engine WebSocket `funding_payment` subscription event into display space.
 * Quote-denominated `payment_amount` stays unscaled; cumulative funding is quote-per-base.
 *
 * @param rawEvent - Raw WebSocket funding-payment event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Funding-payment event in display space.
 */
export function mapEngineServerSubscriptionFundingPaymentEventToDisplay(
  rawEvent: EngineServerSubscriptionFundingPaymentEvent,
  marketsData: WithDisplaySpaceExchangeRates,
): EngineServerSubscriptionFundingPaymentEvent {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawEvent.product_id,
    marketsData,
  );
  if (!exchangeRate) return rawEvent;

  return {
    ...rawEvent,
    open_interest: scaleAmountX18StringToDisplay(
      rawEvent.open_interest,
      exchangeRate,
    ),
    cumulative_funding_long_x18: scalePriceX18StringToDisplay(
      rawEvent.cumulative_funding_long_x18,
      exchangeRate,
    ),
    cumulative_funding_short_x18: scalePriceX18StringToDisplay(
      rawEvent.cumulative_funding_short_x18,
      exchangeRate,
    ),
  };
}

/**
 * Converts any engine WebSocket subscription event into display space.
 * Dimensionless `funding_rate` events are returned unchanged.
 *
 * @param rawEvent - Raw WebSocket subscription event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Subscription event in display space.
 */
export function mapEngineServerSubscriptionEventToDisplay<
  T extends EngineServerSubscriptionEvent,
>(rawEvent: T, marketsData: WithDisplaySpaceExchangeRates): T {
  switch (rawEvent.type) {
    case 'trade':
      return mapEngineServerSubscriptionTradeEventToDisplay(
        rawEvent,
        marketsData,
      ) as T;
    case 'best_bid_offer':
      return mapEngineServerSubscriptionBestBidOfferEventToDisplay(
        rawEvent,
        marketsData,
      ) as T;
    case 'book_depth':
      return mapEngineServerSubscriptionBookDepthEventToDisplay(
        rawEvent,
        marketsData,
      ) as T;
    case 'fill':
      return mapEngineServerSubscriptionFillEventToDisplay(
        rawEvent,
        marketsData,
      ) as T;
    case 'position_change':
      return mapEngineServerSubscriptionPositionChangeEventToDisplay(
        rawEvent,
        marketsData,
      ) as T;
    case 'order_update':
      return mapEngineServerSubscriptionOrderUpdateEventToDisplay(
        rawEvent,
        marketsData,
      ) as T;
    case 'liquidation':
      return mapEngineServerSubscriptionLiquidationEventToDisplay(
        rawEvent,
        marketsData,
      ) as T;
    case 'latest_candlestick':
      return mapEngineServerSubscriptionLatestCandlestickEventToDisplay(
        rawEvent,
        marketsData,
      ) as T;
    case 'funding_payment':
      return mapEngineServerSubscriptionFundingPaymentEventToDisplay(
        rawEvent,
        marketsData,
      ) as T;
    case 'all_bbo':
      return mapEngineServerSubscriptionAllBboEventToDisplay(
        rawEvent,
        marketsData,
      ) as T;
    case 'funding_rate':
      return rawEvent;
  }
}
