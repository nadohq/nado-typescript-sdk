import { BigNumberish, toBigNumber } from './bigNumber';

/**
 * Converts a BigNumberish value to a decimal string in plain notation, keeping every fractional
 * digit. Use {@link toIntegerString} when the receiver expects an integer.
 *
 * @param val
 */
export function toDecimalString(val: BigNumberish): string {
  // toFixed is required as toString gives values with `e`
  return toBigNumber(val).toFixed();
}
