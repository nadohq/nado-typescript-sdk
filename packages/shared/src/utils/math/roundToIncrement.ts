import BigNumber from 'bignumber.js';
import { BigNumberish, toBigNumber } from './bigNumber';

/**
 * Rounds a value to a multiple of `increment` using `roundingMode` (defaults to `BigNumber.ROUND_HALF_UP`).
 * Returns `val` unchanged when `increment` is omitted, empty, or zero.
 *
 * @param val - The value to round.
 * @param increment - The step size to round to.
 * @param roundingMode - BigNumber rounding mode (defaults to `BigNumber.ROUND_HALF_UP`).
 * @returns The rounded value, preserving `number` vs `BigNumber`.
 */
export function roundToIncrement(
  val: number,
  increment: BigNumberish | undefined,
  roundingMode?: BigNumber.RoundingMode,
): number;
export function roundToIncrement(
  val: BigNumber,
  increment: BigNumberish | undefined,
  roundingMode?: BigNumber.RoundingMode,
): BigNumber;
export function roundToIncrement(
  val: number | BigNumber,
  increment: BigNumberish | undefined,
  roundingMode?: BigNumber.RoundingMode,
): number | BigNumber;
export function roundToIncrement(
  val: number | BigNumber,
  increment: BigNumberish | undefined,
  roundingMode: BigNumber.RoundingMode = BigNumber.ROUND_HALF_UP,
): number | BigNumber {
  const inc = increment ? toBigNumber(increment) : undefined;

  if (!inc || inc.isZero()) {
    return val;
  }

  const step = inc.abs();
  const value = toBigNumber(val);
  // `div()` rounds to DECIMAL_PLACES, so use the exact quotient/remainder instead
  const quotient = value.dividedToIntegerBy(step);
  const remainder = value.minus(quotient.times(step));
  if (remainder.isZero()) {
    return val;
  }
  const awayFromZero = remainder.isNegative()
    ? quotient.minus(1)
    : quotient.plus(1);

  // Compare 2 * |remainder| with the increment instead of dividing it by 2
  const doubledRemainder = remainder.abs().times(2);

  let rounded: BigNumber;
  switch (roundingMode) {
    case BigNumber.ROUND_UP:
      rounded = awayFromZero;
      break;
    case BigNumber.ROUND_DOWN:
      rounded = quotient;
      break;
    case BigNumber.ROUND_CEIL:
      rounded = remainder.isNegative() ? quotient : awayFromZero;
      break;
    case BigNumber.ROUND_FLOOR:
      rounded = remainder.isNegative() ? awayFromZero : quotient;
      break;
    case BigNumber.ROUND_HALF_DOWN:
      rounded = doubledRemainder.gt(step) ? awayFromZero : quotient;
      break;
    case BigNumber.ROUND_HALF_EVEN:
      rounded =
        doubledRemainder.gt(step) ||
        (doubledRemainder.eq(step) && !quotient.abs().mod(2).isZero())
          ? awayFromZero
          : quotient;
      break;
    case BigNumber.ROUND_HALF_CEIL:
      rounded =
        doubledRemainder.gt(step) ||
        (doubledRemainder.eq(step) && !remainder.isNegative())
          ? awayFromZero
          : quotient;
      break;
    case BigNumber.ROUND_HALF_FLOOR:
      rounded =
        doubledRemainder.gt(step) ||
        (doubledRemainder.eq(step) && remainder.isNegative())
          ? awayFromZero
          : quotient;
      break;
    case BigNumber.ROUND_HALF_UP:
    default:
      rounded = doubledRemainder.gte(step) ? awayFromZero : quotient;
      break;
  }

  const result = rounded.times(step);
  return typeof val === 'number' ? result.toNumber() : result;
}
