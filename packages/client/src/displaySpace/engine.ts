import {
  EMPTY_ASK_PRICE,
  EMPTY_BID_PRICE,
  EngineMarketPrice,
  EngineOrder,
  EnginePriceTickLiquidity,
  EngineServerSubscriptionLatestCandlestickEvent,
  EngineServerSubscriptionTradeEvent,
  GetEngineMarketLiquidityResponse,
  GetEngineSubaccountSummaryResponse,
  SubaccountIsolatedPosition,
  SubaccountSummaryState,
} from '@nadohq/engine-client';
import {
  PerpBalanceWithProduct,
  ProductEngineType,
  removeDecimals,
  SpotBalanceWithProduct,
  toBigNumber,
} from '@nadohq/shared';
import { isTpSlMaxOrderSize } from '@nadohq/trigger-client';
import { toDisplayAmount, toDisplayPrice } from './conversions';
import {
  getDisplaySpaceExchangeRate,
  WithDisplaySpaceExchangeRates,
} from './shared';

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
    price: toDisplayPrice(toBigNumber(rawEvent.price), exchangeRate).toFixed(),
    taker_qty: toDisplayAmount(
      toBigNumber(rawEvent.taker_qty),
      exchangeRate,
    ).toFixed(),
    maker_qty: toDisplayAmount(
      toBigNumber(rawEvent.maker_qty),
      exchangeRate,
    ).toFixed(),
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
    open_x18: toDisplayPrice(
      toBigNumber(rawEvent.open_x18),
      exchangeRate,
    ).toFixed(),
    high_x18: toDisplayPrice(
      toBigNumber(rawEvent.high_x18),
      exchangeRate,
    ).toFixed(),
    low_x18: toDisplayPrice(
      toBigNumber(rawEvent.low_x18),
      exchangeRate,
    ).toFixed(),
    close_x18: toDisplayPrice(
      toBigNumber(rawEvent.close_x18),
      exchangeRate,
    ).toFixed(),
    volume: toDisplayAmount(
      toBigNumber(rawEvent.volume),
      exchangeRate,
    ).toFixed(),
  };
}
