import { GetIndexerV2SymbolsResponse } from '@nadohq/indexer-client';
import { Market, ProductEngineType, removeDecimals } from '@nadohq/shared';
import { isTpSlMaxOrderSize } from '@nadohq/trigger-client';
import BigNumber from 'bignumber.js';
import {
  toDisplayAmount,
  toDisplayAmountIncrement,
  toDisplayPrice,
  toDisplayPriceIncrement,
  toRawAmount,
} from './conversions';

/**
 * Mapping from product ID to raw-to-display exchange rate (absent when unscaled).
 */
export type DisplaySpaceExchangeRatesByProductId = Record<number, BigNumber>;

/**
 * Structural market-container interface carrying per-product display-space exchange rates.
 */
export interface WithDisplaySpaceExchangeRates {
  /** Product ID to raw-to-display exchange rate map. */
  displaySpaceExchangeRatesByProductId: DisplaySpaceExchangeRatesByProductId;
}

/**
 * A market converted into display space while retaining its raw engine increments
 * for outbound order rounding and validation.
 */
export type DisplaySpaceMarket<T extends Market = Market> = T & {
  /** Unscaled engine price increment (decimal-adjusted). */
  rawPriceIncrement: BigNumber;
  /** Unscaled engine size increment (x18). */
  rawSizeIncrement: BigNumber;
};

/**
 * Looks up a product's raw-to-display exchange rate from a markets container.
 *
 * @param productId - Target product ID.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Exchange rate, or undefined when the product is unscaled or unknown.
 */
export function getDisplaySpaceExchangeRate(
  productId: number | undefined,
  marketsData: WithDisplaySpaceExchangeRates | undefined,
): BigNumber | undefined {
  return productId != null
    ? marketsData?.displaySpaceExchangeRatesByProductId[productId]
    : undefined;
}

/**
 * Extracts non-null per-product exchange rates from a v2 symbols response.
 *
 * @param symbols - Result of `indexerClient.getV2Symbols()`.
 * @returns Exchange rates keyed by product ID.
 */
export function extractDisplaySpaceExchangeRates(
  symbols: GetIndexerV2SymbolsResponse,
): DisplaySpaceExchangeRatesByProductId {
  const rates: DisplaySpaceExchangeRatesByProductId = {};
  Object.values(symbols).forEach(({ productId, exchangeRate }) => {
    if (exchangeRate != null) {
      rates[productId] = exchangeRate;
    }
  });
  return rates;
}

/**
 * Maps any spot/perp market or historical product snapshot into display space,
 * attaching `rawPriceIncrement` and `rawSizeIncrement` for outbound submission.
 *
 * @param rawMarket - Raw engine/indexer market object.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Market with display-space prices, amounts, and increments.
 */
export function mapMarketToDisplay<T extends Market>(
  rawMarket: T,
  marketsData: WithDisplaySpaceExchangeRates,
): DisplaySpaceMarket<T> {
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

  const product =
    rawMarket.product.type === ProductEngineType.SPOT
      ? {
          ...rawMarket.product,
          oraclePrice: toDisplayPrice(
            rawMarket.product.oraclePrice,
            exchangeRate,
          ),
          totalDeposited: toDisplayAmount(
            rawMarket.product.totalDeposited,
            exchangeRate,
          ),
          totalBorrowed: toDisplayAmount(
            rawMarket.product.totalBorrowed,
            exchangeRate,
          ),
        }
      : {
          ...rawMarket.product,
          // Cumulative funding is quote-per-base, so it scales like a price
          cumulativeFundingLong: toDisplayPrice(
            rawMarket.product.cumulativeFundingLong,
            exchangeRate,
          ),
          cumulativeFundingShort: toDisplayPrice(
            rawMarket.product.cumulativeFundingShort,
            exchangeRate,
          ),
          oraclePrice: toDisplayPrice(
            rawMarket.product.oraclePrice,
            exchangeRate,
          ),
          openInterest: toDisplayAmount(
            rawMarket.product.openInterest,
            exchangeRate,
          ),
        };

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
    product: product,
  };
}

/**
 * Scales a raw order amount (x18) to display space, leaving the 1e27 "close entire
 * position" TP/SL marker untouched (it is a dimensionless marker, not a token size).
 *
 * @param rawAmount - Raw order amount (x18).
 * @param exchangeRate - Product's raw-to-display exchange rate.
 * @returns Order amount in display space (or the untouched 1e27 marker).
 */
export function scaleOrderAmountToDisplay(
  rawAmount: BigNumber,
  exchangeRate: BigNumber,
): BigNumber {
  return isTpSlMaxOrderSize(removeDecimals(rawAmount))
    ? rawAmount
    : toDisplayAmount(rawAmount, exchangeRate);
}

/**
 * Scales a display order amount (x18) back to raw engine space, leaving the 1e27
 * "close entire position" TP/SL marker untouched (dimensionless marker, not a token size).
 *
 * @param displayAmount - Display-space order amount (x18).
 * @param exchangeRate - Product's raw-to-display exchange rate.
 * @returns Order amount in raw engine space (or the untouched 1e27 marker).
 */
export function scaleOrderAmountToRaw(
  displayAmount: BigNumber,
  exchangeRate: BigNumber | undefined,
): BigNumber {
  return isTpSlMaxOrderSize(removeDecimals(displayAmount))
    ? displayAmount
    : toRawAmount(displayAmount, exchangeRate);
}
