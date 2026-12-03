import { BigNumberish, removeDecimals, toBigNumber } from '@nadohq/shared';
import BigNumber from 'bignumber.js';
import {
  DisplaySpaceConversionResult,
  isValidDisplayPriceForIncrement,
  roundToDisplayIncrement,
  toDisplayAmount,
  toDisplayPrice,
  toRawAmount,
  toRawPrice,
} from './conversions';
import {
  WithDisplaySpaceExchangeRates,
  getDisplaySpaceExchangeRate,
  scaleOrderAmountToRaw,
} from './shared';

/**
 * Minimal per-market increment fields required by {@link createDisplaySpaceConversions}.
 */
export interface DisplaySpaceMarketIncrements {
  /** Display-space price increment (decimal-adjusted). */
  priceIncrement: BigNumber;
  /** Raw engine price increment (decimal-adjusted). */
  rawPriceIncrement: BigNumber;
  /** Display-space size increment (x18). */
  sizeIncrement: BigNumber;
}

/**
 * Structural static-markets container accepted by {@link createDisplaySpaceConversions}.
 */
export interface DisplaySpaceMarketsContext extends WithDisplaySpaceExchangeRates {
  /** Per-product market increment metadata keyed by product ID. */
  allMarkets: Record<number, DisplaySpaceMarketIncrements>;
}

/**
 * Product-keyed display/raw conversion and tick helpers bound to a static markets snapshot.
 */
export interface DisplaySpaceConversions {
  /** Converts a raw engine price to display space for `productId`. */
  toDisplayPrice: <T extends BigNumber | null | undefined>(
    rawPrice: T,
    productId: number | undefined,
  ) => DisplaySpaceConversionResult<T>;
  /** Converts a raw engine amount to display space for `productId`. */
  toDisplayAmount: <T extends BigNumber | null | undefined>(
    rawAmount: T,
    productId: number | undefined,
  ) => DisplaySpaceConversionResult<T>;
  /** Converts a display price back to raw engine space for `productId`. */
  toRawPrice: <T extends BigNumber | null | undefined>(
    displayPrice: T,
    productId: number | undefined,
  ) => DisplaySpaceConversionResult<T>;
  /** Converts a display amount back to raw engine space for `productId`. */
  toRawAmount: <T extends BigNumber | null | undefined>(
    displayAmount: T,
    productId: number | undefined,
  ) => DisplaySpaceConversionResult<T>;
  /** Display order amount (x18) -> raw engine amount, preserving the 1e27 "close entire position" TP/SL marker. */
  toRawOrderAmount: (
    displayAmount: BigNumberish,
    productId: number | undefined,
  ) => BigNumber;
  /** Validates a display price against the market tick (rejects prices that round to zero raw ticks when display-scaled). */
  isValidPriceForIncrement: (
    val: BigNumberish,
    productId: number | undefined,
  ) => boolean;
  /** Validates a decimal-adjusted display amount against the market size tick (always true when display-scaled). */
  isValidSizeForIncrement: (
    val: BigNumberish,
    productId: number | undefined,
  ) => boolean;
  /** Rounds a display price for UI inputs (clean power-of-10 tick when display-scaled, else nearest price tick). */
  roundDisplayPrice: (
    price: BigNumber,
    productId: number | undefined,
  ) => BigNumber;
  /** Rounds a decimal-adjusted display amount for UI inputs (down to clean power-of-10 tick when display-scaled, else down to size tick). */
  roundDisplayAmount: (
    amount: BigNumber,
    productId: number | undefined,
  ) => BigNumber;
}

/**
 * Builds product-keyed display/raw conversion and tick helpers from a static
 * markets snapshot so app code never reads exchange rates or branches on scaling.
 *
 * @param marketsData - Static markets snapshot containing exchange rates and increments.
 * @returns Bound {@link DisplaySpaceConversions} helpers.
 */
export function createDisplaySpaceConversions(
  marketsData: DisplaySpaceMarketsContext | undefined,
): DisplaySpaceConversions {
  const getMarket = (
    productId: number | undefined,
  ): DisplaySpaceMarketIncrements | undefined =>
    productId != null ? marketsData?.allMarkets[productId] : undefined;

  // Non-unit exchange rates can produce non-terminating display ticks
  const isDisplaySpaceScaled = (productId: number | undefined) => {
    const displaySpaceExchangeRate = getDisplaySpaceExchangeRate(
      productId,
      marketsData,
    );
    return displaySpaceExchangeRate != null && !displaySpaceExchangeRate.eq(1);
  };

  return {
    toDisplayPrice: (rawPrice, productId) =>
      toDisplayPrice(
        rawPrice,
        getDisplaySpaceExchangeRate(productId, marketsData),
      ),
    toDisplayAmount: (rawAmount, productId) =>
      toDisplayAmount(
        rawAmount,
        getDisplaySpaceExchangeRate(productId, marketsData),
      ),
    toRawPrice: (displayPrice, productId) =>
      toRawPrice(
        displayPrice,
        getDisplaySpaceExchangeRate(productId, marketsData),
      ),
    toRawAmount: (displayAmount, productId) =>
      toRawAmount(
        displayAmount,
        getDisplaySpaceExchangeRate(productId, marketsData),
      ),
    toRawOrderAmount: (displayAmount, productId) =>
      scaleOrderAmountToRaw(
        toBigNumber(displayAmount),
        getDisplaySpaceExchangeRate(productId, marketsData),
      ),
    isValidPriceForIncrement: (val, productId) => {
      const market = getMarket(productId);
      if (!market) {
        return true;
      }
      return isValidDisplayPriceForIncrement({
        price: val,
        priceIncrement: market.priceIncrement,
        rawPriceIncrement: market.rawPriceIncrement,
        exchangeRate: getDisplaySpaceExchangeRate(productId, marketsData),
      });
    },
    isValidSizeForIncrement: (val, productId) => {
      const market = getMarket(productId);
      if (!market) {
        return true;
      }
      const size = toBigNumber(val);
      if (!size.isFinite()) {
        return false;
      }
      if (isDisplaySpaceScaled(productId)) {
        return true;
      }
      return size.mod(removeDecimals(market.sizeIncrement)).eq(0);
    },
    roundDisplayPrice: (price, productId) =>
      roundToDisplayIncrement(
        price,
        getMarket(productId)?.priceIncrement,
        isDisplaySpaceScaled(productId),
        BigNumber.ROUND_HALF_UP,
      ),
    roundDisplayAmount: (amount, productId) =>
      roundToDisplayIncrement(
        amount,
        removeDecimals(getMarket(productId)?.sizeIncrement),
        isDisplaySpaceScaled(productId),
        BigNumber.ROUND_DOWN,
      ),
  };
}
