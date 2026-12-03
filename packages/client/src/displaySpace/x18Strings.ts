import { BigNumberish, toBigNumber } from '@nadohq/shared';
import BigNumber from 'bignumber.js';
import { toDisplayAmount, toDisplayPrice } from './conversions';
import { scaleOrderAmountToDisplay } from './shared';

/**
 * Scales an x18 integer price string into display space, rounding to the nearest x18 integer.
 */
export function scalePriceX18StringToDisplay(
  rawPriceX18: BigNumberish,
  exchangeRate: BigNumber,
): string {
  return toDisplayPrice(toBigNumber(rawPriceX18), exchangeRate).toFixed(
    0,
    BigNumber.ROUND_HALF_UP,
  );
}

/**
 * Scales an x18 integer amount string into display space, rounding to the nearest x18 integer.
 */
export function scaleAmountX18StringToDisplay(
  rawAmountX18: BigNumberish,
  exchangeRate: BigNumber,
): string {
  return toDisplayAmount(toBigNumber(rawAmountX18), exchangeRate).toFixed(
    0,
    BigNumber.ROUND_HALF_UP,
  );
}

/**
 * Scales an x18 integer order amount string into display space, preserving the 1e27
 * entire-position TP/SL sentinel and rounding scaled values to the nearest x18 integer.
 */
export function scaleOrderAmountX18StringToDisplay(
  rawAmountX18: BigNumberish,
  exchangeRate: BigNumber,
): string {
  return scaleOrderAmountToDisplay(
    toBigNumber(rawAmountX18),
    exchangeRate,
  ).toFixed(0, BigNumber.ROUND_HALF_UP);
}
