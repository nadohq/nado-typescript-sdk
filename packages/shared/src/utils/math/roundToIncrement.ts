import BigNumber from 'bignumber.js';
import { BigNumberish, toBigNumber } from './bigNumber';
import { RoundedNumberResult } from './rounding';

/**
 * Rounds a value to a multiple of `increment` using `roundingMode` (defaults to `BigNumber.ROUND_HALF_UP`).
 * Returns `val` unchanged when `increment` is omitted, empty, or zero.
 *
 * @param val - The value to round.
 * @param increment - The step size to round to.
 * @param roundingMode - BigNumber rounding mode (defaults to `BigNumber.ROUND_HALF_UP`).
 * @returns The rounded value, preserving `number` vs `BigNumber`.
 */
export function roundToIncrement<T extends number | BigNumber>(
  val: T,
  increment: BigNumberish | undefined,
  roundingMode: BigNumber.RoundingMode = BigNumber.ROUND_HALF_UP,
): RoundedNumberResult<T> {
  const inc = increment ? toBigNumber(increment) : undefined;

  if (!inc || inc.isZero()) {
    return val as RoundedNumberResult<T>;
  }

  const step = inc.abs();
  const value = toBigNumber(val);
  // Use exact quotient/remainder so `div()` doesn't round to DECIMAL_PLACES first
  const quotient = value.dividedToIntegerBy(step);
  const remainder = value.minus(quotient.times(step));
  if (remainder.isZero()) {
    return val as RoundedNumberResult<T>;
  }
  // Map remainder/step to a 1-dp proxy (<0.5, =0.5, >0.5) so BigNumber handles all rounding modes
  const cmp = remainder.abs().times(2).comparedTo(step);
  if (cmp === null) {
    return val as RoundedNumberResult<T>;
  }
  const frac = cmp < 0 ? 0.1 : cmp > 0 ? 0.9 : 0.5;
  const proxy = remainder.isNegative()
    ? quotient.minus(frac)
    : quotient.plus(frac);
  const result = proxy.integerValue(roundingMode).times(step);
  return (
    typeof val === 'number' ? result.toNumber() : result
  ) as RoundedNumberResult<T>;
}
