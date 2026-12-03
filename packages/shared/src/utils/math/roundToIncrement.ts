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
  // Use exact quotient/remainder so `div()` doesn't round to DECIMAL_PLACES first
  const quotient = value.dividedToIntegerBy(step);
  const remainder = value.minus(quotient.times(step));
  if (remainder.isZero()) {
    return val;
  }
  // Map remainder/step to a 1-dp proxy (<0.5, =0.5, >0.5) so BigNumber handles all rounding modes
  const cmp = remainder.abs().times(2).comparedTo(step);
  if (cmp === null) {
    return val;
  }
  const frac = cmp < 0 ? 0.1 : cmp > 0 ? 0.9 : 0.5;
  const proxy = remainder.isNegative()
    ? quotient.minus(frac)
    : quotient.plus(frac);
  const result = proxy.integerValue(roundingMode).times(step);
  return typeof val === 'number' ? result.toNumber() : result;
}
