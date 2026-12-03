import { BigNumbers, removeDecimals } from '@nadohq/shared';

/**
 * Engine placeholder bid price for an empty bid side of the orderbook.
 */
export const EMPTY_BID_PRICE = BigNumbers.ZERO;

/**
 * Engine placeholder ask price for an empty ask side of the orderbook.
 */
export const EMPTY_ASK_PRICE = removeDecimals(BigNumbers.MAX_I128);
