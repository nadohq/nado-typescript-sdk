import { BigNumbers, removeDecimals, toBigNumber } from '@nadohq/shared';
import BigNumber from 'bignumber.js';

/**
 * Engine placeholder bid price for an empty bid side of the orderbook.
 */
export const EMPTY_BID_PRICE = BigNumbers.ZERO;

/**
 * Engine placeholder ask price for an empty ask side of the orderbook.
 */
export const EMPTY_ASK_PRICE = removeDecimals(BigNumbers.MAX_I128);

/**
 * Dimensionless marker size (x18) used for "close entire position" TP/SL orders.
 * Large enough to cover any position without overflowing backend math.
 */
export const TPSL_MAX_ORDER_SIZE_WITH_DECIMALS = toBigNumber('1e27');

/**
 * Checks whether a decimal-adjusted order amount represents the "close entire position"
 * TP/SL marker (allowing <1% tolerance for size-increment rounding).
 *
 * @param decimalAdjustedAmount - Decimal-adjusted order amount.
 * @returns `true` if the amount matches the entire-position TP/SL marker.
 */
export function isTpSlMaxOrderSize(
  decimalAdjustedAmount: BigNumber | undefined,
): boolean {
  if (!decimalAdjustedAmount) {
    return false;
  }

  const decimalAdjustedTpSlOrderSize = removeDecimals(
    TPSL_MAX_ORDER_SIZE_WITH_DECIMALS,
  );
  // Loose (<1%) comparison because orders are rounded to the market's size increment
  const diff = decimalAdjustedAmount.abs().minus(decimalAdjustedTpSlOrderSize);
  return diff.div(decimalAdjustedTpSlOrderSize).abs().lt(0.01);
}
