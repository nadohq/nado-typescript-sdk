import BigNumber from 'bignumber.js';
import { toBigNumber } from './bigNumber';

/**
 * Rounds a value to a specified number of decimal places.
 *
 * @param val - The value to round.
 * @param decimalPlaces - Number of decimal places to round to (defaults to `4`).
 * @param roundingMode - BigNumber rounding mode (defaults to `BigNumber.ROUND_HALF_UP`).
 * @returns The rounded value, preserving `number` vs `BigNumber`.
 */
export function roundToDecimalPlaces(
  val: number,
  decimalPlaces?: number,
  roundingMode?: BigNumber.RoundingMode,
): number;
export function roundToDecimalPlaces(
  val: BigNumber,
  decimalPlaces?: number,
  roundingMode?: BigNumber.RoundingMode,
): BigNumber;
export function roundToDecimalPlaces(
  val: number | BigNumber,
  decimalPlaces?: number,
  roundingMode?: BigNumber.RoundingMode,
): number | BigNumber;
export function roundToDecimalPlaces(
  val: number | BigNumber,
  decimalPlaces = 4,
  roundingMode: BigNumber.RoundingMode = BigNumber.ROUND_HALF_UP,
): number | BigNumber {
  const rounded = toBigNumber(val).decimalPlaces(decimalPlaces, roundingMode);
  return typeof val === 'number' ? rounded.toNumber() : rounded;
}

/**
 * Rounds a value to a specified number of significant digits.
 *
 * @param val - The value to round.
 * @param significantDigits - Number of significant digits to round to (defaults to `8`).
 * @param roundingMode - BigNumber rounding mode (defaults to `BigNumber.ROUND_HALF_UP`).
 * @returns The rounded value, preserving `number` vs `BigNumber`.
 */
export function roundToPrecision(
  val: number,
  significantDigits?: number,
  roundingMode?: BigNumber.RoundingMode,
): number;
export function roundToPrecision(
  val: BigNumber,
  significantDigits?: number,
  roundingMode?: BigNumber.RoundingMode,
): BigNumber;
export function roundToPrecision(
  val: number | BigNumber,
  significantDigits?: number,
  roundingMode?: BigNumber.RoundingMode,
): number | BigNumber;
export function roundToPrecision(
  val: number | BigNumber,
  significantDigits = 8,
  roundingMode: BigNumber.RoundingMode = BigNumber.ROUND_HALF_UP,
): number | BigNumber {
  const rounded = toBigNumber(val).precision(significantDigits, roundingMode);
  return typeof val === 'number' ? rounded.toNumber() : rounded;
}
