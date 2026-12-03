import { BigNumberish, roundToIncrement, toBigNumber } from '@nadohq/shared';
import BigNumber from 'bignumber.js';

/**
 * Preserves `null` / `undefined` in return types for display-space conversion helpers.
 */
export type DisplaySpaceConversionResult<
  T extends BigNumber | null | undefined,
> = T extends BigNumber ? BigNumber : T;

// Shift before dividing so tiny values keep full precision past DECIMAL_PLACES
function divWithPrecision(
  numerator: BigNumber,
  denominator: BigNumber,
): BigNumber {
  const shift = Math.max(0, (denominator.e ?? 0) - (numerator.e ?? 0));
  return numerator.shiftedBy(shift).div(denominator).shiftedBy(-shift);
}

/**
 * Converts a raw engine price to display space (`rawPrice / exchangeRate`).
 * No-op when `exchangeRate` is undefined or `rawPrice` is nullish.
 *
 * @param rawPrice - Raw engine price.
 * @param exchangeRate - Product's raw-to-display exchange rate.
 * @returns Price in display space.
 */
export function toDisplayPrice<T extends BigNumber | null | undefined>(
  rawPrice: T,
  exchangeRate: BigNumber | undefined,
): DisplaySpaceConversionResult<T> {
  return (
    rawPrice != null && exchangeRate != null
      ? divWithPrecision(rawPrice, exchangeRate)
      : rawPrice
  ) as DisplaySpaceConversionResult<T>;
}

/**
 * Converts a raw engine amount to display space (`rawAmount * exchangeRate`).
 * No-op when `exchangeRate` is undefined or `rawAmount` is nullish.
 *
 * @param rawAmount - Raw engine amount.
 * @param exchangeRate - Product's raw-to-display exchange rate.
 * @returns Amount in display space.
 */
export function toDisplayAmount<T extends BigNumber | null | undefined>(
  rawAmount: T,
  exchangeRate: BigNumber | undefined,
): DisplaySpaceConversionResult<T> {
  return (
    rawAmount != null && exchangeRate != null
      ? rawAmount.times(exchangeRate)
      : rawAmount
  ) as DisplaySpaceConversionResult<T>;
}

/**
 * Converts a display price back to raw engine space (`displayPrice * exchangeRate`).
 * No-op when `exchangeRate` is undefined or `displayPrice` is nullish.
 *
 * @param displayPrice - Display-space price.
 * @param exchangeRate - Product's raw-to-display exchange rate.
 * @returns Price in raw engine space.
 */
export function toRawPrice<T extends BigNumber | null | undefined>(
  displayPrice: T,
  exchangeRate: BigNumber | undefined,
): DisplaySpaceConversionResult<T> {
  return (
    displayPrice != null && exchangeRate != null
      ? displayPrice.times(exchangeRate)
      : displayPrice
  ) as DisplaySpaceConversionResult<T>;
}

/**
 * Converts a display amount back to raw engine space (`displayAmount / exchangeRate`).
 * No-op when `exchangeRate` is undefined or `displayAmount` is nullish.
 *
 * @param displayAmount - Display-space amount.
 * @param exchangeRate - Product's raw-to-display exchange rate.
 * @returns Amount in raw engine space.
 */
export function toRawAmount<T extends BigNumber | null | undefined>(
  displayAmount: T,
  exchangeRate: BigNumber | undefined,
): DisplaySpaceConversionResult<T> {
  return (
    displayAmount != null && exchangeRate != null
      ? divWithPrecision(displayAmount, exchangeRate)
      : displayAmount
  ) as DisplaySpaceConversionResult<T>;
}

// Rounding a repeating display increment (e.g. 1/3 -> 0.0333...) down to 6 sd
// keeps the input step below the real tick without long decimals.
const DISPLAY_INCREMENT_SD = 6;

/**
 * Converts a raw price increment to display space, rounding down to 6 significant
 * digits only when the scaled increment is non-terminating.
 *
 * @param rawIncrement - Raw engine price increment.
 * @param exchangeRate - Product's raw-to-display exchange rate.
 * @returns Price increment in display space.
 */
export function toDisplayPriceIncrement(
  rawIncrement: BigNumber,
  exchangeRate: BigNumber | undefined,
): BigNumber {
  if (!exchangeRate || exchangeRate.eq(1)) return rawIncrement;

  const displayIncrement = toDisplayPrice(rawIncrement, exchangeRate);
  return toRawPrice(displayIncrement, exchangeRate).eq(rawIncrement)
    ? displayIncrement
    : displayIncrement.sd(DISPLAY_INCREMENT_SD, BigNumber.ROUND_DOWN);
}

/**
 * Converts a raw amount increment to display space, rounding down to 6 significant
 * digits only when the scaled increment is non-terminating.
 *
 * @param rawIncrement - Raw engine size increment.
 * @param exchangeRate - Product's raw-to-display exchange rate.
 * @returns Size increment in display space.
 */
export function toDisplayAmountIncrement(
  rawIncrement: BigNumber,
  exchangeRate: BigNumber | undefined,
): BigNumber {
  if (!exchangeRate || exchangeRate.eq(1)) return rawIncrement;

  const displayIncrement = toDisplayAmount(rawIncrement, exchangeRate);
  return toRawAmount(displayIncrement, exchangeRate).eq(rawIncrement)
    ? displayIncrement
    : displayIncrement.sd(DISPLAY_INCREMENT_SD, BigNumber.ROUND_DOWN);
}

/**
 * Rounds an increment to 1 significant digit for deriving display format specifiers
 * when display-scaled increments have non-clean decimals (e.g. `0.0333333` -> `0.03`).
 *
 * @param increment - Price or size increment.
 * @returns Increment rounded to 1 significant digit, or nullish if input is nullish.
 */
export function getRoundedIncrement<T extends BigNumber | null | undefined>(
  increment: T,
): DisplaySpaceConversionResult<T> {
  return (
    increment != null ? increment.sd(1) : increment
  ) as DisplaySpaceConversionResult<T>;
}

/**
 * Parameters for {@link isValidDisplayPriceForIncrement}.
 */
export interface IsValidDisplayPriceForIncrementParams {
  /** Candidate display-space price. */
  price: BigNumberish;
  /** Display-space price increment. */
  priceIncrement: BigNumber;
  /** Raw engine price increment. */
  rawPriceIncrement: BigNumber;
  /** Product's raw-to-display exchange rate, or undefined when unscaled. */
  exchangeRate: BigNumber | undefined;
}

/**
 * Validates a display price against the market tick. Scaled markets skip exact
 * modulo checks (display ticks can be non-terminating) but still reject prices
 * that round to zero raw ticks on submission.
 *
 * @param params - Price, increments, and optional exchange rate.
 * @returns `true` if the price is valid for the market's tick rules.
 */
export function isValidDisplayPriceForIncrement({
  price,
  priceIncrement,
  rawPriceIncrement,
  exchangeRate,
}: IsValidDisplayPriceForIncrementParams): boolean {
  const displayPrice = toBigNumber(price);
  if (exchangeRate != null && !exchangeRate.eq(1)) {
    const rawPrice = toRawPrice(displayPrice, exchangeRate);
    return roundToIncrement(
      rawPrice,
      rawPriceIncrement,
      BigNumber.ROUND_HALF_UP,
    ).gt(0);
  }
  return displayPrice.mod(priceIncrement).eq(0);
}

/**
 * Rounds a display value for UI inputs. Scaled markets round to the largest
 * power-of-10 step at or below `increment` (`10^e`), keeping numbers clean
 * without ugly non-decimal multiples or ever rounding a 1-tick amount to zero.
 *
 * @param value - Display-space value to round.
 * @param increment - Display-space price or size increment.
 * @param isDisplaySpaceScaled - Whether the market has a non-unit exchange rate.
 * @param roundingMode - BigNumber rounding mode (defaults to `BigNumber.ROUND_HALF_UP`).
 * @returns Rounded display value.
 */
export function roundToDisplayIncrement(
  value: BigNumber,
  increment: BigNumber | undefined,
  isDisplaySpaceScaled: boolean,
  roundingMode: BigNumber.RoundingMode = BigNumber.ROUND_HALF_UP,
): BigNumber {
  if (!increment || increment.isZero() || increment.e == null) {
    return value;
  }
  const step = isDisplaySpaceScaled
    ? toBigNumber(10).pow(increment.e)
    : increment;
  return roundToIncrement(value, step, roundingMode);
}
