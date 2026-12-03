import BigNumber from 'bignumber.js';
import { toBigNumber } from './bigNumber';

/**
 * Widens numeric literal inputs to `number` while preserving `BigNumber` inputs.
 */
export type RoundedNumberResult<T extends number | BigNumber> = T extends number
  ? number
  : BigNumber;

/**
 * Rounds a value to a specified number of decimal places.
 *
 * @param val - The value to round.
 * @param decimalPlaces - Number of decimal places to round to (defaults to `4`).
 * @param roundingMode - BigNumber rounding mode (defaults to `BigNumber.ROUND_HALF_UP`).
 * @returns The rounded value, preserving `number` vs `BigNumber`.
 */
export function roundToDecimalPlaces<T extends number | BigNumber>(
  val: T,
  decimalPlaces = 4,
  roundingMode: BigNumber.RoundingMode = BigNumber.ROUND_HALF_UP,
): RoundedNumberResult<T> {
  const rounded = toBigNumber(val).decimalPlaces(decimalPlaces, roundingMode);
  return (
    typeof val === 'number' ? rounded.toNumber() : rounded
  ) as RoundedNumberResult<T>;
}

/**
 * Rounds a value to a specified number of significant digits.
 *
 * @param val - The value to round.
 * @param significantDigits - Number of significant digits to round to (defaults to `8`).
 * @param roundingMode - BigNumber rounding mode (defaults to `BigNumber.ROUND_HALF_UP`).
 * @returns The rounded value, preserving `number` vs `BigNumber`.
 */
export function roundToPrecision<T extends number | BigNumber>(
  val: T,
  significantDigits = 8,
  roundingMode: BigNumber.RoundingMode = BigNumber.ROUND_HALF_UP,
): RoundedNumberResult<T> {
  const rounded = toBigNumber(val).precision(significantDigits, roundingMode);
  return (
    typeof val === 'number' ? rounded.toNumber() : rounded
  ) as RoundedNumberResult<T>;
}
