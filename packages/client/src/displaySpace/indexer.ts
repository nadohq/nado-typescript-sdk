import {
  Candlestick,
  IndexerCollateralEvent,
  IndexerEvent,
  IndexerEventBalanceStateSnapshot,
  IndexerLiquidationEvent,
  IndexerMatchEvent,
  IndexerOraclePrice,
  IndexerOrder,
  IndexerPerpPrices,
  IndexerPosition,
  IndexerProductPayment,
  IndexerSettlementEvent,
  IndexerSubaccountSnapshot,
  IndexerV2Symbol,
  IndexerV2TickerResponse,
} from '@nadohq/indexer-client';
import { Market, toBigNumber } from '@nadohq/shared';
import BigNumber from 'bignumber.js';
import {
  toDisplayAmount,
  toDisplayAmountIncrement,
  toDisplayPrice,
  toDisplayPriceIncrement,
} from './conversions';
import {
  WithDisplaySpaceExchangeRates,
  getDisplaySpaceExchangeRate,
  mapMarketToDisplay,
  scaleOrderAmountToDisplay,
} from './shared';
import {
  scaleOrderAmountX18StringToDisplay,
  scalePriceX18StringToDisplay,
} from './x18Strings';

/**
 * An indexer v2 symbol converted into display space while retaining its raw engine
 * increments for outbound order rounding and validation.
 */
export type DisplaySpaceIndexerV2Symbol = IndexerV2Symbol & {
  /** Unscaled engine price increment (decimal-adjusted). */
  rawPriceIncrement: BigNumber;
  /** Unscaled engine size increment (x18 string). */
  rawSizeIncrement: string;
};

function mapSnapshotStateToDisplay<
  T extends {
    preBalance: { amount: BigNumber; productId: number };
    postBalance: { amount: BigNumber; productId: number };
    market: Market;
  },
>(rawState: T, marketsData: WithDisplaySpaceExchangeRates): T {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawState.market.productId,
    marketsData,
  );
  if (!exchangeRate) return rawState;
  return {
    ...rawState,
    preBalance: {
      ...rawState.preBalance,
      amount: toDisplayAmount(rawState.preBalance.amount, exchangeRate),
    },
    postBalance: {
      ...rawState.postBalance,
      amount: toDisplayAmount(rawState.postBalance.amount, exchangeRate),
    },
    market: mapMarketToDisplay(rawState.market, marketsData),
  };
}

/**
 * Converts an indexer event (including `IndexerEventWithTx`) and its balance state
 * snapshot into display space. Spot interest is base-denominated and scales; perp
 * funding is quote-denominated and stays raw.
 *
 * @param rawEvent - Raw indexer event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Indexer event in display space.
 */
export function mapIndexerEventToDisplay<
  T extends IndexerEventBalanceStateSnapshot,
  TEvent extends IndexerEvent<T>,
>(rawEvent: TEvent, marketsData: WithDisplaySpaceExchangeRates): TEvent {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawEvent.productId,
    marketsData,
  );
  if (!exchangeRate) return rawEvent;
  return {
    ...rawEvent,
    state: mapSnapshotStateToDisplay(rawEvent.state, marketsData),
    trackedVars: {
      ...rawEvent.trackedVars,
      // Spot interest is paid in base units; perp funding is paid in quote USD
      netInterestUnrealized: toDisplayAmount(
        rawEvent.trackedVars.netInterestUnrealized,
        exchangeRate,
      ),
      netInterestCumulative: toDisplayAmount(
        rawEvent.trackedVars.netInterestCumulative,
        exchangeRate,
      ),
    },
  };
}

/**
 * Converts an indexer subaccount snapshot and all its balance events into display space.
 *
 * @param rawSnapshot - Raw indexer subaccount snapshot.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Subaccount snapshot in display space.
 */
export function mapIndexerSubaccountSnapshotToDisplay(
  rawSnapshot: IndexerSubaccountSnapshot,
  marketsData: WithDisplaySpaceExchangeRates,
): IndexerSubaccountSnapshot {
  return {
    ...rawSnapshot,
    balances: rawSnapshot.balances.map((rawBalance) =>
      mapIndexerEventToDisplay(rawBalance, marketsData),
    ),
  };
}

function mapMatchBalancesToDisplay<T extends IndexerMatchEvent['preBalances']>(
  rawBalances: T,
  exchangeRate: BigNumber,
): T {
  return {
    ...rawBalances,
    base: {
      ...rawBalances.base,
      amount: toDisplayAmount(rawBalances.base.amount, exchangeRate),
    },
  };
}

/**
 * Converts an historical indexer order into display space, preserving the 1e27
 * entire-position TP/SL marker on `amount`.
 *
 * @param rawOrder - Raw indexer order.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Indexer order in display space.
 */
export function mapIndexerOrderToDisplay(
  rawOrder: IndexerOrder,
  marketsData: WithDisplaySpaceExchangeRates,
): IndexerOrder {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawOrder.productId,
    marketsData,
  );
  if (!exchangeRate) return rawOrder;
  return {
    ...rawOrder,
    price: toDisplayPrice(rawOrder.price, exchangeRate),
    amount: scaleOrderAmountToDisplay(rawOrder.amount, exchangeRate),
    baseFilled: toDisplayAmount(rawOrder.baseFilled, exchangeRate),
    closedAmount: toDisplayAmount(rawOrder.closedAmount, exchangeRate),
    preBalances: mapMatchBalancesToDisplay(rawOrder.preBalances, exchangeRate),
    postBalances: mapMatchBalancesToDisplay(
      rawOrder.postBalances,
      exchangeRate,
    ),
  };
}

/**
 * Converts an indexer match event into display space, preserving the 1e27
 * entire-position TP/SL marker on `order.amount`.
 *
 * @param rawEvent - Raw indexer match event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Match event in display space.
 */
export function mapIndexerMatchEventToDisplay(
  rawEvent: IndexerMatchEvent,
  marketsData: WithDisplaySpaceExchangeRates,
): IndexerMatchEvent {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawEvent.productId,
    marketsData,
  );
  if (!exchangeRate) return rawEvent;
  return {
    ...rawEvent,
    order: {
      ...rawEvent.order,
      priceX18: scalePriceX18StringToDisplay(
        rawEvent.order.priceX18,
        exchangeRate,
      ),
      amount: scaleOrderAmountX18StringToDisplay(
        rawEvent.order.amount,
        exchangeRate,
      ),
    },
    baseFilled: toDisplayAmount(rawEvent.baseFilled, exchangeRate),
    cumulativeBaseFilled: toDisplayAmount(
      rawEvent.cumulativeBaseFilled,
      exchangeRate,
    ),
    closedAmount: toDisplayAmount(rawEvent.closedAmount, exchangeRate),
    preBalances: mapMatchBalancesToDisplay(rawEvent.preBalances, exchangeRate),
    postBalances: mapMatchBalancesToDisplay(
      rawEvent.postBalances,
      exchangeRate,
    ),
  };
}

function mapIndexerProductPaymentToDisplay(
  rawPayment: IndexerProductPayment,
  marketsData: WithDisplaySpaceExchangeRates,
  scalePaymentAmount: boolean,
): IndexerProductPayment {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawPayment.productId,
    marketsData,
  );
  if (!exchangeRate) return rawPayment;
  return {
    ...rawPayment,
    paymentAmount: scalePaymentAmount
      ? toDisplayAmount(rawPayment.paymentAmount, exchangeRate)
      : rawPayment.paymentAmount,
    balanceAmount: toDisplayAmount(rawPayment.balanceAmount, exchangeRate),
    oraclePrice: toDisplayPrice(rawPayment.oraclePrice, exchangeRate),
  };
}

/**
 * Converts a spot interest payment into display space. Spot interest is paid in
 * base units, so `paymentAmount` scales with `exchangeRate`.
 *
 * @param rawPayment - Raw indexer spot interest payment.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Payment in display space.
 */
export function mapIndexerSpotInterestPaymentToDisplay(
  rawPayment: IndexerProductPayment,
  marketsData: WithDisplaySpaceExchangeRates,
): IndexerProductPayment {
  return mapIndexerProductPaymentToDisplay(rawPayment, marketsData, true);
}

/**
 * Converts a perp funding payment into display space. Perp funding is paid in
 * quote USD, so `paymentAmount` stays unscaled.
 *
 * @param rawPayment - Raw indexer perp funding payment.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Payment in display space.
 */
export function mapIndexerPerpFundingPaymentToDisplay(
  rawPayment: IndexerProductPayment,
  marketsData: WithDisplaySpaceExchangeRates,
): IndexerProductPayment {
  return mapIndexerProductPaymentToDisplay(rawPayment, marketsData, false);
}

function mapLiquidatedBalance<
  T extends NonNullable<
    IndexerLiquidationEvent['spot'] | IndexerLiquidationEvent['perp']
  >,
>(
  rawEntry: T | undefined,
  marketsData: WithDisplaySpaceExchangeRates,
): T | undefined {
  if (!rawEntry) return undefined;
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawEntry.indexerEvent.state.market.productId,
    marketsData,
  );
  if (!exchangeRate) return rawEntry;
  return {
    ...rawEntry,
    amountLiquidated: toDisplayAmount(rawEntry.amountLiquidated, exchangeRate),
    indexerEvent: mapIndexerEventToDisplay(rawEntry.indexerEvent, marketsData),
  };
}

/**
 * Converts an indexer liquidation event (spot, perp, and quote legs) into display space.
 *
 * @param rawEvent - Raw indexer liquidation event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Liquidation event in display space.
 */
export function mapIndexerLiquidationEventToDisplay(
  rawEvent: IndexerLiquidationEvent,
  marketsData: WithDisplaySpaceExchangeRates,
): IndexerLiquidationEvent {
  return {
    ...rawEvent,
    spot: mapLiquidatedBalance(rawEvent.spot, marketsData),
    perp: mapLiquidatedBalance(rawEvent.perp, marketsData),
    quote: {
      ...rawEvent.quote,
      indexerEvent: mapIndexerEventToDisplay(
        rawEvent.quote.indexerEvent,
        marketsData,
      ),
    },
  };
}

/**
 * Converts an indexer settlement event into display space.
 *
 * @param rawEvent - Raw indexer settlement event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Settlement event in display space.
 */
export function mapIndexerSettlementEventToDisplay(
  rawEvent: IndexerSettlementEvent,
  marketsData: WithDisplaySpaceExchangeRates,
): IndexerSettlementEvent {
  if (
    !getDisplaySpaceExchangeRate(
      rawEvent.snapshot.market.productId,
      marketsData,
    )
  ) {
    return rawEvent;
  }
  return {
    ...rawEvent,
    snapshot: mapSnapshotStateToDisplay(rawEvent.snapshot, marketsData),
  };
}

/**
 * Converts an indexer OHLCV candlestick into display space.
 *
 * @param rawCandlestick - Raw indexer candlestick.
 * @param marketsData - Container holding display-space exchange rates.
 * @param productId - Product ID for the candlestick's market.
 * @returns Candlestick in display space.
 */
export function mapIndexerCandlestickToDisplay(
  rawCandlestick: Candlestick,
  marketsData: WithDisplaySpaceExchangeRates,
  productId: number,
): Candlestick {
  const exchangeRate = getDisplaySpaceExchangeRate(productId, marketsData);
  if (!exchangeRate) return rawCandlestick;
  return {
    ...rawCandlestick,
    open: toDisplayPrice(rawCandlestick.open, exchangeRate),
    high: toDisplayPrice(rawCandlestick.high, exchangeRate),
    low: toDisplayPrice(rawCandlestick.low, exchangeRate),
    close: toDisplayPrice(rawCandlestick.close, exchangeRate),
    volume: toDisplayAmount(rawCandlestick.volume, exchangeRate),
  };
}

/**
 * Converts an indexer oracle price entry into display space.
 *
 * @param rawOraclePrice - Raw indexer oracle price.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Oracle price in display space.
 */
export function mapIndexerOraclePriceToDisplay(
  rawOraclePrice: IndexerOraclePrice,
  marketsData: WithDisplaySpaceExchangeRates,
): IndexerOraclePrice {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawOraclePrice.productId,
    marketsData,
  );
  if (!exchangeRate) return rawOraclePrice;
  return {
    ...rawOraclePrice,
    oraclePrice: toDisplayPrice(rawOraclePrice.oraclePrice, exchangeRate),
  };
}

/**
 * Converts indexer perpetual index/mark prices into display space.
 *
 * @param rawPerpPrices - Raw indexer perp prices.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Perp prices in display space.
 */
export function mapIndexerPerpPricesToDisplay(
  rawPerpPrices: IndexerPerpPrices,
  marketsData: WithDisplaySpaceExchangeRates,
): IndexerPerpPrices {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawPerpPrices.productId,
    marketsData,
  );
  if (!exchangeRate) return rawPerpPrices;
  return {
    ...rawPerpPrices,
    indexPrice: toDisplayPrice(rawPerpPrices.indexPrice, exchangeRate),
    markPrice: toDisplayPrice(rawPerpPrices.markPrice, exchangeRate),
  };
}

/**
 * Converts an indexer position history record into display space.
 *
 * @param rawPosition - Raw indexer position record.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Position record in display space.
 */
export function mapIndexerPositionToDisplay(
  rawPosition: IndexerPosition,
  marketsData: WithDisplaySpaceExchangeRates,
): IndexerPosition {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawPosition.productId,
    marketsData,
  );
  if (!exchangeRate) return rawPosition;
  return {
    ...rawPosition,
    amount: toDisplayAmount(rawPosition.amount, exchangeRate),
    maxAmount: toDisplayAmount(rawPosition.maxAmount, exchangeRate),
    totalOpenAmount: toDisplayAmount(rawPosition.totalOpenAmount, exchangeRate),
    totalCloseAmount: toDisplayAmount(
      rawPosition.totalCloseAmount,
      exchangeRate,
    ),
    liquidatedAmount: toDisplayAmount(
      rawPosition.liquidatedAmount,
      exchangeRate,
    ),
    // Spot net interest is base-denominated; perp funding stays quote-denominated
    netInterestPayment: toDisplayAmount(
      rawPosition.netInterestPayment,
      exchangeRate,
    ),
    averageEntryPrice: toDisplayPrice(
      rawPosition.averageEntryPrice,
      exchangeRate,
    ),
    averageExitPrice: toDisplayPrice(
      rawPosition.averageExitPrice,
      exchangeRate,
    ),
  };
}

/**
 * Converts an indexer collateral event (deposit/withdrawal/transfer) and its spot
 * balance snapshot into display space.
 *
 * @param rawEvent - Raw indexer collateral event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Collateral event in display space.
 */
export function mapIndexerCollateralEventToDisplay(
  rawEvent: IndexerCollateralEvent,
  marketsData: WithDisplaySpaceExchangeRates,
): IndexerCollateralEvent {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawEvent.snapshot.market.productId,
    marketsData,
  );
  if (!exchangeRate) return rawEvent;

  return {
    ...rawEvent,
    amount: toDisplayAmount(rawEvent.amount, exchangeRate),
    newAmount: toDisplayAmount(rawEvent.newAmount, exchangeRate),
    snapshot: mapSnapshotStateToDisplay(rawEvent.snapshot, marketsData),
  };
}

/**
 * Converts an indexer v2 ticker into display space. Quote-denominated `quoteVolume`
 * and dimensionless `priceChangePercent24h` stay unscaled.
 *
 * @param rawTicker - Raw indexer v2 ticker.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns V2 ticker in display space.
 */
export function mapIndexerV2TickerToDisplay(
  rawTicker: IndexerV2TickerResponse,
  marketsData: WithDisplaySpaceExchangeRates,
): IndexerV2TickerResponse {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawTicker.productId,
    marketsData,
  );
  if (!exchangeRate) return rawTicker;

  return {
    ...rawTicker,
    lastPrice: toDisplayPrice(
      toBigNumber(rawTicker.lastPrice),
      exchangeRate,
    ).toNumber(),
    baseVolume: toDisplayAmount(
      toBigNumber(rawTicker.baseVolume),
      exchangeRate,
    ).toNumber(),
  };
}

/**
 * Converts an indexer v2 symbol into display space, retaining `rawPriceIncrement`
 * and `rawSizeIncrement`. Quote-denominated `minSize` and `maxOpenInterest` stay raw.
 *
 * @param rawSymbol - Raw indexer v2 symbol.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns V2 symbol with display-space increments and preserved raw increments.
 */
export function mapIndexerV2SymbolToDisplay(
  rawSymbol: IndexerV2Symbol,
  marketsData: WithDisplaySpaceExchangeRates,
): DisplaySpaceIndexerV2Symbol {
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
      toBigNumber(rawSymbol.sizeIncrement),
      exchangeRate,
    ).toFixed(0, BigNumber.ROUND_DOWN),
    rawPriceIncrement: rawSymbol.priceIncrement,
    rawSizeIncrement: rawSymbol.sizeIncrement,
  };
}
