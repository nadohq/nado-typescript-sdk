import {
  NuanzeMarketPosition,
  NuanzeOpenPosition,
} from '@nadohq/nuanze-client';
import { toDisplayAmount, toDisplayPrice } from './conversions';
import {
  WithDisplaySpaceExchangeRates,
  getDisplaySpaceExchangeRate,
} from './shared';

/**
 * Converts a Nuanze market position (or superset such as {@link NuanzeOpenPosition})
 * into display space. Quote USD fields (`notional`, `upnl`, `margin`) stay unscaled.
 *
 * @param rawPosition - Raw Nuanze market position.
 * @param marketsData - Container holding display-space exchange rates.
 * @param productId - Product ID for the position's market.
 * @returns Position in display space.
 */
export function mapNuanzeMarketPositionToDisplay<
  T extends NuanzeMarketPosition,
>(
  rawPosition: T,
  marketsData: WithDisplaySpaceExchangeRates,
  productId: number,
): T {
  const exchangeRate = getDisplaySpaceExchangeRate(productId, marketsData);
  if (!exchangeRate) return rawPosition;

  return {
    ...rawPosition,
    amount: toDisplayAmount(rawPosition.amount, exchangeRate),
    entryPrice: toDisplayPrice(rawPosition.entryPrice, exchangeRate),
  };
}

/**
 * Converts a Nuanze global open position into display space using its embedded `productId`.
 *
 * @param rawPosition - Raw Nuanze open position.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Open position in display space.
 */
export function mapNuanzeOpenPositionToDisplay(
  rawPosition: NuanzeOpenPosition,
  marketsData: WithDisplaySpaceExchangeRates,
): NuanzeOpenPosition {
  return mapNuanzeMarketPositionToDisplay(
    rawPosition,
    marketsData,
    rawPosition.productId,
  );
}
