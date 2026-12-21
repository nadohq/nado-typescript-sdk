import {
  NuanzeCandle,
  NuanzeCollateralFlow,
  NuanzeMarket,
  NuanzeMarketPosition,
  NuanzeMarketTrade,
  NuanzeOpenPosition,
  NuanzePositionLeg,
  NuanzeWalletPosition,
  NuanzeWalletTrade,
} from '@nadohq/nuanze-client';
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
} from './shared';

/**
 * A Nuanze market (or `NuanzeMarketDetail`) converted into display space while
 * retaining its raw engine increments for outbound order rounding and validation.
 */
export type DisplaySpaceNuanzeMarket<T extends NuanzeMarket = NuanzeMarket> =
  T & {
    /** Unscaled engine price increment (decimal-adjusted). */
    rawPriceIncrement: BigNumber;
    /** Unscaled engine size increment (x18). */
    rawSizeIncrement: BigNumber;
  };

/**
 * Converts a Nuanze market (or `NuanzeMarketDetail`) into display space, retaining
 * `rawPriceIncrement` and `rawSizeIncrement`. Quote USD fields (`minSize`,
 * `latest.volume24h`, `latest.openInterest`, `marketValue`) stay unscaled.
 *
 * @param rawMarket - Raw Nuanze market or market detail.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Market in display space with preserved raw increments.
 */
export function mapNuanzeMarketToDisplay<T extends NuanzeMarket>(
  rawMarket: T,
  marketsData: WithDisplaySpaceExchangeRates,
): DisplaySpaceNuanzeMarket<T> {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawMarket.productId,
    marketsData,
  );
  if (!exchangeRate) {
    return {
      ...rawMarket,
      rawPriceIncrement: rawMarket.priceIncrement,
      rawSizeIncrement: rawMarket.sizeIncrement,
    };
  }

  return {
    ...rawMarket,
    priceIncrement: toDisplayPriceIncrement(
      rawMarket.priceIncrement,
      exchangeRate,
    ),
    sizeIncrement: toDisplayAmountIncrement(
      rawMarket.sizeIncrement,
      exchangeRate,
    ),
    rawPriceIncrement: rawMarket.priceIncrement,
    rawSizeIncrement: rawMarket.sizeIncrement,
    latest: rawMarket.latest
      ? {
          ...rawMarket.latest,
          midPrice: toDisplayPrice(rawMarket.latest.midPrice, exchangeRate),
          bidPrice: toDisplayPrice(rawMarket.latest.bidPrice, exchangeRate),
          askPrice: toDisplayPrice(rawMarket.latest.askPrice, exchangeRate),
        }
      : null,
  };
}

/**
 * Converts the fields every Nuanze position leg shares into display space.
 */
function mapNuanzePositionLegToDisplay<T extends NuanzePositionLeg>(
  rawPosition: T,
  exchangeRate: BigNumber,
): T {
  return {
    ...rawPosition,
    amount: toDisplayAmount(rawPosition.amount, exchangeRate),
    entryPrice: toDisplayPrice(rawPosition.entryPrice, exchangeRate),
  };
}

/**
 * Converts a Nuanze market position into display space. Quote USD fields (`notional`, `upnl`,
 * `margin`) stay unscaled. Price filters of `getMarketPositions` (`minEntryPrice`,
 * `maxEntryPrice`) are raw prices, so convert display values with `toRawPrice` before sending.
 *
 * @param rawPosition - Raw Nuanze market position.
 * @param marketsData - Container holding display-space exchange rates.
 * @param productId - Product ID for the position's market.
 * @returns Position in display space.
 */
export function mapNuanzeMarketPositionToDisplay<
  T extends NuanzeMarketPosition,
>(
  rawPosition: T,
  marketsData: WithDisplaySpaceExchangeRates,
  productId: number,
): T {
  const exchangeRate = getDisplaySpaceExchangeRate(productId, marketsData);
  if (!exchangeRate) return rawPosition;

  return {
    ...mapNuanzePositionLegToDisplay(rawPosition, exchangeRate),
    liquidationPrice: toDisplayPrice(
      rawPosition.liquidationPrice,
      exchangeRate,
    ),
  };
}

/**
 * Converts a Nuanze global open position into display space using its embedded `productId`.
 *
 * @param rawPosition - Raw Nuanze open position.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Open position in display space.
 */
export function mapNuanzeOpenPositionToDisplay(
  rawPosition: NuanzeOpenPosition,
  marketsData: WithDisplaySpaceExchangeRates,
): NuanzeOpenPosition {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawPosition.productId,
    marketsData,
  );
  if (!exchangeRate) return rawPosition;

  return mapNuanzePositionLegToDisplay(rawPosition, exchangeRate);
}

/**
 * Converts a Nuanze wallet position snapshot into display space. Quote USD fields
 * (`notional`, `unrealizedPnl`) stay unscaled.
 *
 * @param rawPosition - Raw Nuanze wallet position.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Wallet position in display space.
 */
export function mapNuanzeWalletPositionToDisplay(
  rawPosition: NuanzeWalletPosition,
  marketsData: WithDisplaySpaceExchangeRates,
): NuanzeWalletPosition {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawPosition.productId,
    marketsData,
  );
  if (!exchangeRate) return rawPosition;

  return {
    ...rawPosition,
    amount: toDisplayAmount(rawPosition.amount, exchangeRate),
    oraclePrice: toDisplayPrice(rawPosition.oraclePrice, exchangeRate),
  };
}

/**
 * Converts a Nuanze market tape trade or wallet trade into display space.
 * Quote USD `notional` stays unscaled.
 *
 * @param rawTrade - Raw Nuanze market or wallet trade.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Trade in display space.
 */
export function mapNuanzeTradeToDisplay<
  T extends NuanzeMarketTrade | NuanzeWalletTrade,
>(rawTrade: T, marketsData: WithDisplaySpaceExchangeRates): T {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawTrade.productId,
    marketsData,
  );
  if (!exchangeRate) return rawTrade;

  return {
    ...rawTrade,
    price: toDisplayPrice(rawTrade.price, exchangeRate),
    amount: toDisplayAmount(rawTrade.amount, exchangeRate),
  };
}

/**
 * Converts a Nuanze OHLCV candle into display space.
 *
 * @param rawCandle - Raw Nuanze candle.
 * @param marketsData - Container holding display-space exchange rates.
 * @param productId - Product ID for the candle's market.
 * @returns Candle in display space.
 */
export function mapNuanzeCandleToDisplay(
  rawCandle: NuanzeCandle,
  marketsData: WithDisplaySpaceExchangeRates,
  productId: number,
): NuanzeCandle {
  const exchangeRate = getDisplaySpaceExchangeRate(productId, marketsData);
  if (!exchangeRate) return rawCandle;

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
 * Converts a Nuanze collateral flow event into display space.
 * Quote USD `usdValue` stays unscaled.
 *
 * @param rawFlow - Raw Nuanze collateral flow event.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Collateral flow event in display space.
 */
export function mapNuanzeCollateralFlowToDisplay(
  rawFlow: NuanzeCollateralFlow,
  marketsData: WithDisplaySpaceExchangeRates,
): NuanzeCollateralFlow {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawFlow.productId,
    marketsData,
  );
  if (!exchangeRate) return rawFlow;

  return {
    ...rawFlow,
    assetAmount: toDisplayAmount(rawFlow.assetAmount, exchangeRate),
    oraclePrice: toDisplayPrice(rawFlow.oraclePrice, exchangeRate),
  };
}
