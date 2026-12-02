import BigNumber from 'bignumber.js';
import { BigNumberish, toBigNumber } from './bigNumber';

/**
 * Rounds a value to a multiple of `increment` using the optional `roundingMode`.
 * Returns `val` unchanged when `increment` is omitted, empty, or zero.
 *
 * @param val - The value to round.
 * @param increment - The step size to round to.
 * @param roundingMode - Optional BigNumber rounding mode.
 * @returns The rounded value, preserving `number` vs `BigNumber`.
 */
export function roundToIncrement<T extends number | BigNumber>(
  val: T,
  increment: BigNumberish | undefined,
  roundingMode?: BigNumber.RoundingMode,
): T {
  const inc = increment ? toBigNumber(increment) : undefined;

  if (!inc || inc.isZero()) {
    return val;
  }

  const rounded = toBigNumber(val)
    .div(inc)
    .dp(0, roundingMode)
    .multipliedBy(inc);
  return (typeof val === 'number' ? rounded.toNumber() : rounded) as T;
}
