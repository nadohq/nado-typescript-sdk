import { toBigNumber } from '@nadohq/shared';
import { TriggerOrderInfo } from '@nadohq/trigger-client';
import { toDisplayAmount, toDisplayPrice } from './conversions';
import {
  WithDisplaySpaceExchangeRates,
  getDisplaySpaceExchangeRate,
  scaleOrderAmountToDisplay,
} from './shared';

/**
 * Converts a trigger order info record into display space.
 * `serverOrder` intentionally stays raw because the EIP-712 signature binds its values.
 *
 * @param rawInfo - Raw trigger order info.
 * @param marketsData - Container holding display-space exchange rates.
 * @returns Trigger order info with `order` in display space and `serverOrder` untouched.
 */
export function mapTriggerOrderInfoToDisplay(
  rawInfo: TriggerOrderInfo,
  marketsData: WithDisplaySpaceExchangeRates,
): TriggerOrderInfo {
  const exchangeRate = getDisplaySpaceExchangeRate(
    rawInfo.order.productId,
    marketsData,
  );
  if (!exchangeRate) return rawInfo;

  const { triggerCriteria } = rawInfo.order;
  return {
    ...rawInfo,
    order: {
      ...rawInfo.order,
      price: toDisplayPrice(rawInfo.order.price, exchangeRate),
      amount: scaleOrderAmountToDisplay(rawInfo.order.amount, exchangeRate),
      triggerCriteria:
        triggerCriteria.type === 'price'
          ? {
              ...triggerCriteria,
              criteria: {
                ...triggerCriteria.criteria,
                triggerPrice: toDisplayPrice(
                  toBigNumber(triggerCriteria.criteria.triggerPrice),
                  exchangeRate,
                ).toFixed(),
              },
            }
          : {
              ...triggerCriteria,
              criteria: {
                ...triggerCriteria.criteria,
                amounts: triggerCriteria.criteria.amounts?.map((rawAmount) =>
                  toDisplayAmount(
                    toBigNumber(rawAmount),
                    exchangeRate,
                  ).toFixed(),
                ),
              },
            },
    },
  };
}
