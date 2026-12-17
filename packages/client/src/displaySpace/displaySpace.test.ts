import { describe, expect, it } from '@jest/globals';
import {
  EMPTY_ASK_PRICE,
  EMPTY_BID_PRICE,
  EngineBboHistorySample,
  EngineMarketPrice,
  EngineOrder,
  EnginePriceTickLiquidity,
  EngineServerSubscriptionAllBboEvent,
  EngineServerSubscriptionBestBidOfferEvent,
  EngineServerSubscriptionBookDepthEvent,
  EngineServerSubscriptionFillEvent,
  EngineServerSubscriptionFundingPaymentEvent,
  EngineServerSubscriptionFundingRateEvent,
  EngineServerSubscriptionLatestCandlestickEvent,
  EngineServerSubscriptionLiquidationEvent,
  EngineServerSubscriptionOrderUpdateEvent,
  EngineServerSubscriptionPositionChangeEvent,
  EngineServerSubscriptionTradeEvent,
  EngineSymbol,
  GetEngineMarketLiquidityResponse,
  GetEngineSubaccountSummaryResponse,
  NlpPool,
  SubaccountIsolatedPosition,
} from '@nadohq/engine-client';
import {
  Candlestick,
  GetIndexerV2SymbolsResponse,
  IndexerCollateralEvent,
  IndexerEvent,
  IndexerEventSpotStateSnapshot,
  IndexerLiquidationEvent,
  IndexerMatchEvent,
  IndexerOraclePrice,
  IndexerOrder,
  IndexerPerpPrices,
  IndexerPosition,
  IndexerProductPayment,
  IndexerSettlementEvent,
  IndexerSubaccountSnapshot,
  IndexerV2Symbol,
} from '@nadohq/indexer-client';
import {
  MobileFeedTrade,
  MobileSocialFeedItem,
  MobileSocialFeedItemPatch,
  MobileSocialFeedPositionAction,
  MobileSocialFeedPositionCard,
  MobileSocialFeedPositionChart,
  MobileSocialFeedPositionHistory,
  MobileSocialFeedPositionHistoryCard,
  MobileSocialFeedPositionPatch,
  MobileSocialFeedPublishablePosition,
  MobileSocialFeedReply,
  MobileSocialFeedThreadGroup,
  MobileSocialFeedTradeRow,
} from '@nadohq/mobile-client';
import {
  NuanzeCollateralFlow,
  NuanzeMarket,
  NuanzeMarketPosition,
  NuanzeMarketTrade,
  NuanzeOpenPosition,
  NuanzeWalletPosition,
} from '@nadohq/nuanze-client';
import {
  BigNumbers,
  PerpBalanceWithProduct,
  PerpMarket,
  ProductEngineType,
  SpotBalanceWithProduct,
  SpotMarket,
  addDecimals,
  removeDecimals,
  roundToIncrement,
  toBigNumber,
} from '@nadohq/shared';
import {
  TPSL_MAX_ORDER_SIZE_WITH_DECIMALS,
  TriggerOrderInfo,
  isTpSlMaxOrderSize,
} from '@nadohq/trigger-client';
import BigNumber from 'bignumber.js';
import {
  getRoundedIncrement,
  isValidDisplayPriceForIncrement,
  roundToDisplayIncrement,
  toDisplayAmount,
  toDisplayAmountIncrement,
  toDisplayPrice,
  toDisplayPriceIncrement,
  toRawAmount,
  toRawPrice,
} from './conversions';
import {
  DisplaySpaceMarketsContext,
  createDisplaySpaceConversions,
} from './createDisplaySpaceConversions';
import {
  mapEngineDynamicFeeQuoteToDisplay,
  mapEngineMarketLiquidityToDisplay,
  mapEngineMarketPriceToDisplay,
  mapEngineMaxWithdrawableToDisplay,
  mapEngineNlpPoolToDisplay,
  mapEngineOrderToDisplay,
  mapEnginePriceTickLiquidityToDisplay,
  mapEngineServerSubscriptionAllBboEventToDisplay,
  mapEngineServerSubscriptionBestBidOfferEventToDisplay,
  mapEngineServerSubscriptionBookDepthEventToDisplay,
  mapEngineServerSubscriptionEventToDisplay,
  mapEngineServerSubscriptionFillEventToDisplay,
  mapEngineServerSubscriptionFundingPaymentEventToDisplay,
  mapEngineServerSubscriptionLatestCandlestickEventToDisplay,
  mapEngineServerSubscriptionLiquidationEventToDisplay,
  mapEngineServerSubscriptionOrderUpdateEventToDisplay,
  mapEngineServerSubscriptionPositionChangeEventToDisplay,
  mapEngineServerSubscriptionTradeEventToDisplay,
  mapEngineSubaccountSummaryToDisplay,
  mapEngineSymbolToDisplay,
  mapSubaccountIsolatedPositionToDisplay,
} from './engine';
import {
  mapIndexerCandlestickToDisplay,
  mapIndexerCollateralEventToDisplay,
  mapIndexerEventToDisplay,
  mapIndexerLiquidationEventToDisplay,
  mapIndexerMatchEventToDisplay,
  mapIndexerOraclePriceToDisplay,
  mapIndexerOrderToDisplay,
  mapIndexerPerpFundingPaymentToDisplay,
  mapIndexerPerpPricesToDisplay,
  mapIndexerPositionToDisplay,
  mapIndexerSettlementEventToDisplay,
  mapIndexerSpotInterestPaymentToDisplay,
  mapIndexerSubaccountSnapshotToDisplay,
  mapIndexerV2SymbolToDisplay,
  mapIndexerV2TickerToDisplay,
} from './indexer';
import {
  mapMobileFeedTradeToDisplay,
  mapMobileSocialFeedItemPatchToDisplay,
  mapMobileSocialFeedItemToDisplay,
  mapMobileSocialFeedPositionActionToDisplay,
  mapMobileSocialFeedPositionCardToDisplay,
  mapMobileSocialFeedPositionChartToDisplay,
  mapMobileSocialFeedPositionHistoryCardToDisplay,
  mapMobileSocialFeedPositionHistoryToDisplay,
  mapMobileSocialFeedPositionPatchToDisplay,
  mapMobileSocialFeedPublishablePositionToDisplay,
  mapMobileSocialFeedReplyToDisplay,
  mapMobileSocialFeedThreadGroupToDisplay,
  mapMobileSocialFeedTradeRowToDisplay,
} from './mobile';
import {
  mapNuanzeCandleToDisplay,
  mapNuanzeCollateralFlowToDisplay,
  mapNuanzeMarketPositionToDisplay,
  mapNuanzeMarketToDisplay,
  mapNuanzeOpenPositionToDisplay,
  mapNuanzeTradeToDisplay,
  mapNuanzeWalletPositionToDisplay,
} from './nuanze';
import {
  WithDisplaySpaceExchangeRates,
  extractDisplaySpaceExchangeRates,
  mapMarketToDisplay,
  scaleOrderAmountToRaw,
} from './shared';
import { mapTriggerOrderInfoToDisplay } from './trigger';

const PID = 42;
const UNSCALED_PID = 2;

function marketsWithRate(
  rate: BigNumber.Value | undefined,
): WithDisplaySpaceExchangeRates {
  return {
    displaySpaceExchangeRatesByProductId:
      rate != null ? { [PID]: toBigNumber(rate) } : {},
  };
}

function perpMarket(): PerpMarket {
  return {
    productId: PID,
    type: ProductEngineType.PERP,
    minSize: addDecimals('1'),
    priceIncrement: toBigNumber('0.1'),
    sizeIncrement: addDecimals('0.01'),
    product: {
      type: ProductEngineType.PERP,
      productId: PID,
      oraclePrice: toBigNumber(600),
      openInterest: toBigNumber(25),
      cumulativeFundingLong: toBigNumber(12),
      cumulativeFundingShort: toBigNumber(24),
      longWeightInitial: toBigNumber('0.9'),
      shortWeightInitial: toBigNumber('1.1'),
      longWeightMaintenance: toBigNumber('0.95'),
      shortWeightMaintenance: toBigNumber('1.05'),
    },
  };
}

function getSafeMarketPrices(marketPrice: EngineMarketPrice) {
  const isBidEmpty = EMPTY_BID_PRICE.eq(marketPrice.bid);
  const isAskEmpty = EMPTY_ASK_PRICE.eq(marketPrice.ask);
  const safeBid = isBidEmpty ? undefined : marketPrice.bid;
  const safeAsk = isAskEmpty ? undefined : marketPrice.ask;
  const safeMidPrice =
    safeBid && safeAsk ? safeBid.plus(safeAsk).div(2) : undefined;
  return { safeBid, safeAsk, safeMidPrice };
}

function calcEstimatedLiquidationPrice({
  maintHealth,
  amount,
  oraclePrice,
  longWeightMaintenance,
  shortWeightMaintenance,
}: {
  maintHealth: BigNumber;
  amount: BigNumber;
  oraclePrice: BigNumber;
  longWeightMaintenance: BigNumber;
  shortWeightMaintenance: BigNumber;
}) {
  const weight = amount.isPositive()
    ? longWeightMaintenance
    : shortWeightMaintenance;
  return oraclePrice.minus(
    maintHealth.div(amount.multipliedBy(BigNumbers.ONE.minus(weight))),
  );
}

describe('displaySpace conversions and helpers', () => {
  it('isTpSlMaxOrderSize matches the 1e27 marker within <1% tolerance', () => {
    const decimalAdjustedMaxSize = removeDecimals(
      TPSL_MAX_ORDER_SIZE_WITH_DECIMALS,
    );
    expect(isTpSlMaxOrderSize(undefined)).toBe(false);
    expect(isTpSlMaxOrderSize(decimalAdjustedMaxSize)).toBe(true);
    expect(isTpSlMaxOrderSize(decimalAdjustedMaxSize.negated())).toBe(true);
    expect(isTpSlMaxOrderSize(toBigNumber(1))).toBe(false);
    expect(isTpSlMaxOrderSize(decimalAdjustedMaxSize.times(1.005))).toBe(true);
    // Exactly 1% off is outside the tolerance
    expect(isTpSlMaxOrderSize(decimalAdjustedMaxSize.times('1.01'))).toBe(
      false,
    );
    expect(isTpSlMaxOrderSize(decimalAdjustedMaxSize.times(1.02))).toBe(false);
  });

  it('preserves null and undefined in scalar conversions', () => {
    const rate = toBigNumber(8);
    expect(toDisplayPrice(null, rate)).toBeNull();
    expect(toDisplayPrice(undefined, rate)).toBeUndefined();
    expect(toDisplayAmount(null, rate)).toBeNull();
    expect(toDisplayAmount(undefined, rate)).toBeUndefined();
    expect(toRawPrice(null, rate)).toBeNull();
    expect(toRawPrice(undefined, rate)).toBeUndefined();
    expect(toRawAmount(null, rate)).toBeNull();
    expect(toRawAmount(undefined, rate)).toBeUndefined();
  });

  it('extractDisplaySpaceExchangeRates collects only non-null rates', () => {
    const symbols = {
      'BTC-PERP': { productId: UNSCALED_PID, exchangeRate: null },
      'SNDK-PERP': { productId: PID, exchangeRate: toBigNumber(8) },
      SPYx: { productId: 99, exchangeRate: toBigNumber('1.00156') },
    } as unknown as GetIndexerV2SymbolsResponse;

    const rates = extractDisplaySpaceExchangeRates(symbols);
    expect(rates[UNSCALED_PID]).toBeUndefined();
    expect(rates[PID]?.toFixed()).toBe('8');
    expect(rates[99]?.toFixed()).toBe('1.00156');
  });

  it('getRoundedIncrement rounds to 1 significant digit and preserves nullish values', () => {
    expect(getRoundedIncrement(toBigNumber('0.0333333')).toFixed()).toBe(
      '0.03',
    );
    expect(getRoundedIncrement(toBigNumber('0.0125')).toFixed()).toBe('0.01');
    expect(getRoundedIncrement(undefined)).toBeUndefined();
    expect(getRoundedIncrement(null)).toBeNull();
  });

  it('display increments stay exact when possible and round down otherwise', () => {
    const rawPriceIncrement = toBigNumber('0.1');
    const rawSizeIncrement = addDecimals('0.01');

    const tests: Array<{
      input: BigNumber.Value | undefined;
      expected: { priceIncrement: string; sizeIncrement: BigNumber };
    }> = [
      // Rate of 1 leaves the raw ticks untouched
      {
        input: 1,
        expected: { priceIncrement: '0.1', sizeIncrement: addDecimals('0.01') },
      },
      // 4:1 split: 0.1 / 4 = 0.025 terminates
      {
        input: 4,
        expected: {
          priceIncrement: '0.025',
          sizeIncrement: addDecimals('0.04'),
        },
      },
      // 8:1 split: 0.1 / 8 = 0.0125 terminates
      {
        input: 8,
        expected: {
          priceIncrement: '0.0125',
          sizeIncrement: addDecimals('0.08'),
        },
      },
      // 3:1 split: 0.1 / 3 repeats, so round down to 6 sd
      {
        input: 3,
        expected: {
          priceIncrement: '0.0333333',
          sizeIncrement: addDecimals('0.03'),
        },
      },
      // 1:2 reverse split: 0.1 / 0.5 = 0.2
      {
        input: '0.5',
        expected: {
          priceIncrement: '0.2',
          sizeIncrement: addDecimals('0.005'),
        },
      },
      // Unscaled
      {
        input: undefined,
        expected: { priceIncrement: '0.1', sizeIncrement: addDecimals('0.01') },
      },
    ];

    for (const { input, expected } of tests) {
      const exchangeRate = input === undefined ? undefined : toBigNumber(input);
      expect(
        toDisplayPriceIncrement(rawPriceIncrement, exchangeRate).toFixed(),
      ).toBe(expected.priceIncrement);
      expect(
        toDisplayAmountIncrement(rawSizeIncrement, exchangeRate).eq(
          expected.sizeIncrement,
        ),
      ).toBe(true);
    }
  });

  it('display-to-raw rounding converges on raw increments', () => {
    const rawPriceInc = toBigNumber('0.1');
    const rawSizeInc = addDecimals('0.01');

    const tests: Array<{
      input: {
        rate: BigNumber | undefined;
        displayPrice: string;
        displayAmount: string;
      };
      expected: { rawPrice: string; rawAmount: BigNumber };
    }> = [
      // 3:1 non-terminating tick round-trips to exact raw multiples
      {
        input: {
          rate: toBigNumber(3),
          displayPrice: '100.03',
          displayAmount: '3.04',
        },
        expected: { rawPrice: '300.1', rawAmount: addDecimals('1.01') },
      },
      // 8:1 split
      {
        input: {
          rate: toBigNumber(8),
          displayPrice: '75.01',
          displayAmount: '8.04',
        },
        expected: { rawPrice: '600.1', rawAmount: addDecimals('1.01') },
      },
      // 1:2 reverse split
      {
        input: {
          rate: toBigNumber('0.5'),
          displayPrice: '1200.2',
          displayAmount: '0.505',
        },
        expected: { rawPrice: '600.1', rawAmount: addDecimals('1.01') },
      },
      // Unscaled
      {
        input: {
          rate: undefined,
          displayPrice: '600.14',
          displayAmount: '1.014',
        },
        expected: { rawPrice: '600.1', rawAmount: addDecimals('1.01') },
      },
    ];

    for (const { input, expected } of tests) {
      const rawPrice = roundToIncrement(
        toRawPrice(toBigNumber(input.displayPrice), input.rate),
        rawPriceInc,
      );
      const rawAmount = roundToIncrement(
        toRawAmount(addDecimals(input.displayAmount), input.rate),
        rawSizeInc,
      );

      expect(rawPrice.mod(rawPriceInc).isZero()).toBe(true);
      expect(rawPrice.toFixed()).toBe(expected.rawPrice);
      expect(rawAmount.mod(rawSizeInc).isZero()).toBe(true);
      expect(rawAmount.eq(expected.rawAmount)).toBe(true);
    }
  });

  it('financial formulas stay invariant across exchange rates', () => {
    const rawAmount = addDecimals('2.5');
    const rawEntry = toBigNumber(600);
    const rawOracle = toBigNumber(660);
    const maintHealth = addDecimals('400');
    const weights = {
      longWeightMaintenance: toBigNumber('0.95'),
      shortWeightMaintenance: toBigNumber('1.05'),
    };
    const rawNotional = removeDecimals(rawAmount).times(rawOracle);
    const rawPnl = removeDecimals(rawAmount).times(rawOracle.minus(rawEntry));
    const rawLiq = calcEstimatedLiquidationPrice({
      maintHealth,
      amount: rawAmount,
      oraclePrice: rawOracle,
      ...weights,
    });

    const tests: Array<{ input: BigNumber | undefined }> = [
      { input: toBigNumber(8) },
      { input: toBigNumber(3) },
      { input: toBigNumber('0.5') },
      { input: undefined },
    ];

    for (const { input: rate } of tests) {
      const factor = rate ?? BigNumbers.ONE;
      const displayAmount = toDisplayAmount(rawAmount, rate);
      const displayEntry = toDisplayPrice(rawEntry, rate);
      const displayOracle = toDisplayPrice(rawOracle, rate);

      const displayNotional =
        removeDecimals(displayAmount).times(displayOracle);
      const displayPnl = removeDecimals(displayAmount).times(
        displayOracle.minus(displayEntry),
      );
      const displayLiq = calcEstimatedLiquidationPrice({
        maintHealth,
        amount: displayAmount,
        oraclePrice: displayOracle,
        ...weights,
      });

      expect(displayNotional.minus(rawNotional).abs().lt('1e-9')).toBe(true);
      expect(displayPnl.minus(rawPnl).abs().lt('1e-9')).toBe(true);
      expect(displayLiq.minus(rawLiq.div(factor)).abs().lt('1e-9')).toBe(true);
    }
  });

  it('isValidDisplayPriceForIncrement rejects scaled prices that round to zero raw ticks', () => {
    const rawPriceIncrement = toBigNumber('0.1');

    const tests: Array<{
      input: { price: string; rate: BigNumber.Value | undefined };
      expected: boolean;
    }> = [
      // Scaled (rate 3, raw tick 0.1): 0.001 * 3 = 0.003 rounds to 0 raw ticks
      { input: { price: '0.001', rate: 3 }, expected: false },
      // Just below half a raw tick: 0.016 * 3 = 0.048 rounds to 0
      { input: { price: '0.016', rate: 3 }, expected: false },
      // Just above half a raw tick: 0.017 * 3 = 0.051 rounds to 0.1 (non-multiple allowed)
      { input: { price: '0.017', rate: 3 }, expected: true },
      // Normal scaled non-multiple passes
      { input: { price: '10.123', rate: 3 }, expected: true },
      // Reverse split (rate 0.5, raw tick 0.1)
      { input: { price: '0.09', rate: '0.5' }, expected: false },
      { input: { price: '0.11', rate: '0.5' }, expected: true },
      // Unscaled enforces exact modulo
      { input: { price: '10.1', rate: undefined }, expected: true },
      { input: { price: '10.05', rate: undefined }, expected: false },
      { input: { price: '0.001', rate: undefined }, expected: false },
      // Rate 1 behaves like unscaled and enforces exact modulo
      { input: { price: '10.1', rate: 1 }, expected: true },
      { input: { price: '10.05', rate: 1 }, expected: false },
    ];

    for (const { input, expected } of tests) {
      const exchangeRate =
        input.rate !== undefined ? toBigNumber(input.rate) : undefined;
      const priceIncrement = toDisplayPriceIncrement(
        rawPriceIncrement,
        exchangeRate,
      );

      expect(
        isValidDisplayPriceForIncrement({
          price: input.price,
          priceIncrement,
          rawPriceIncrement,
          exchangeRate,
        }),
      ).toBe(expected);
    }
  });

  it('roundToDisplayIncrement keeps scaled inputs clean without zeroing 1-tick amounts', () => {
    const tests: Array<{
      input: {
        value: string;
        increment: string | undefined;
        isDisplaySpaceScaled: boolean;
        roundingMode?: BigNumber.RoundingMode;
      };
      expected: string;
    }> = [
      // SNDK 8:1 price tick 0.0125 -> power-of-10 step 0.01 (2dp)
      {
        input: {
          value: '75.264999',
          increment: '0.0125',
          isDisplaySpaceScaled: true,
        },
        expected: '75.26',
      },
      {
        input: {
          value: '75.266',
          increment: '0.0125',
          isDisplaySpaceScaled: true,
        },
        expected: '75.27',
      },
      // SNDK 8:1 size tick 0.008 -> power-of-10 step 0.001 (3dp, rounded down)
      {
        input: {
          value: '4.17648',
          increment: '0.008',
          isDisplaySpaceScaled: true,
          roundingMode: BigNumber.ROUND_DOWN,
        },
        expected: '4.176',
      },
      // SPYx xStocks price tick 0.099844 -> step 0.01
      {
        input: {
          value: '600.1234',
          increment: '0.099844',
          isDisplaySpaceScaled: true,
        },
        expected: '600.12',
      },
      // SPYx xStocks size tick 0.00100156 -> step 0.001 (3dp)
      {
        input: {
          value: '1.234567',
          increment: '0.00100156',
          isDisplaySpaceScaled: true,
          roundingMode: BigNumber.ROUND_DOWN,
        },
        expected: '1.234',
      },
      // 3:1 split repeating price tick 0.0333333 -> step 0.01 (2dp)
      {
        input: {
          value: '200.1234',
          increment: '0.0333333',
          isDisplaySpaceScaled: true,
        },
        expected: '200.12',
      },
      // 3:1 split 1-tick size 0.018 rounded down -> 0.01 (never zeroes a 1-tick amount)
      {
        input: {
          value: '0.018',
          increment: '0.018',
          isDisplaySpaceScaled: true,
          roundingMode: BigNumber.ROUND_DOWN,
        },
        expected: '0.01',
      },
      // Large scaled tick 12.5 -> step 10
      {
        input: {
          value: '1234',
          increment: '12.5',
          isDisplaySpaceScaled: true,
          roundingMode: BigNumber.ROUND_DOWN,
        },
        expected: '1230',
      },
      // Unscaled rounds to the exact increment (e.g. 0.05)
      {
        input: {
          value: '10.07',
          increment: '0.05',
          isDisplaySpaceScaled: false,
        },
        expected: '10.05',
      },
      // Missing increment is a no-op
      {
        input: {
          value: '10.12345',
          increment: undefined,
          isDisplaySpaceScaled: true,
        },
        expected: '10.12345',
      },
    ];

    for (const { input, expected } of tests) {
      const actual = roundToDisplayIncrement(
        toBigNumber(input.value),
        input.increment ? toBigNumber(input.increment) : undefined,
        input.isDisplaySpaceScaled,
        input.roundingMode,
      );
      expect(actual.toFixed()).toBe(expected);
    }
  });
});

describe('createDisplaySpaceConversions', () => {
  const UNIT_RATE_PID = 7;
  const marketsContext: DisplaySpaceMarketsContext = {
    displaySpaceExchangeRatesByProductId: {
      [PID]: toBigNumber(8),
      [UNIT_RATE_PID]: toBigNumber(1),
    },
    allMarkets: {
      [PID]: {
        priceIncrement: toBigNumber('0.0125'),
        rawPriceIncrement: toBigNumber('0.1'),
        sizeIncrement: addDecimals('0.008'),
      },
      [UNSCALED_PID]: {
        priceIncrement: toBigNumber('0.05'),
        rawPriceIncrement: toBigNumber('0.05'),
        sizeIncrement: addDecimals('0.01'),
      },
      [UNIT_RATE_PID]: {
        priceIncrement: toBigNumber('0.1'),
        rawPriceIncrement: toBigNumber('0.1'),
        sizeIncrement: addDecimals('0.01'),
      },
    },
  };

  it('binds scalar conversions, order amount scaling, validation, and UI rounding', () => {
    const conversions = createDisplaySpaceConversions(marketsContext);

    // Conversions
    expect(conversions.toDisplayPrice(toBigNumber(800), PID).toFixed()).toBe(
      '100',
    );
    expect(conversions.toDisplayAmount(addDecimals('2'), PID).toFixed()).toBe(
      addDecimals('16').toFixed(),
    );
    expect(conversions.toRawPrice(toBigNumber(100), PID).toFixed()).toBe('800');
    expect(conversions.toRawAmount(addDecimals('16'), PID).toFixed()).toBe(
      addDecimals('2').toFixed(),
    );
    expect(conversions.toDisplayPrice(undefined, PID)).toBeUndefined();
    expect(conversions.toDisplayPrice(null, PID)).toBeNull();
    expect(
      conversions.toDisplayPrice(toBigNumber(800), UNSCALED_PID).toFixed(),
    ).toBe('800');

    // toRawOrderAmount preserves 1e27 marker and scales regular x18 amounts
    expect(
      conversions
        .toRawOrderAmount(TPSL_MAX_ORDER_SIZE_WITH_DECIMALS, PID)
        .eq(TPSL_MAX_ORDER_SIZE_WITH_DECIMALS),
    ).toBe(true);
    expect(
      conversions.toRawOrderAmount(addDecimals('16'), PID).eq(addDecimals('2')),
    ).toBe(true);

    // Price validation
    expect(conversions.isValidPriceForIncrement('75.123', PID)).toBe(true);
    expect(conversions.isValidPriceForIncrement('0.001', PID)).toBe(false);
    expect(conversions.isValidPriceForIncrement(Infinity, PID)).toBe(false);
    expect(conversions.isValidPriceForIncrement(NaN, PID)).toBe(false);
    expect(conversions.isValidPriceForIncrement('abc', PID)).toBe(false);
    expect(conversions.isValidPriceForIncrement('10.05', UNSCALED_PID)).toBe(
      true,
    );
    expect(conversions.isValidPriceForIncrement('10.03', UNSCALED_PID)).toBe(
      false,
    );
    // Rate 1 enforces exact modulo like unscaled
    expect(conversions.isValidPriceForIncrement('10.1', UNIT_RATE_PID)).toBe(
      true,
    );
    expect(conversions.isValidPriceForIncrement('10.05', UNIT_RATE_PID)).toBe(
      false,
    );
    // Unknown market returns true
    expect(conversions.isValidPriceForIncrement('10.03', 999)).toBe(true);

    // Size validation
    expect(conversions.isValidSizeForIncrement('1.23456', PID)).toBe(true);
    expect(conversions.isValidSizeForIncrement('abc', PID)).toBe(false);
    expect(conversions.isValidSizeForIncrement(NaN, PID)).toBe(false);
    expect(conversions.isValidSizeForIncrement(Infinity, PID)).toBe(false);
    expect(conversions.isValidSizeForIncrement('1.05', UNSCALED_PID)).toBe(
      true,
    );
    expect(conversions.isValidSizeForIncrement('1.005', UNSCALED_PID)).toBe(
      false,
    );
    expect(conversions.isValidSizeForIncrement('1.005', UNIT_RATE_PID)).toBe(
      false,
    );
    expect(conversions.isValidSizeForIncrement('1.005', 999)).toBe(true);

    // UI rounding
    expect(
      conversions.roundDisplayPrice(toBigNumber('75.266'), PID).toFixed(),
    ).toBe('75.27');
    expect(
      conversions
        .roundDisplayPrice(toBigNumber('10.07'), UNSCALED_PID)
        .toFixed(),
    ).toBe('10.05');
    expect(
      conversions.roundDisplayAmount(toBigNumber('4.17648'), PID).toFixed(),
    ).toBe('4.176');
    expect(
      conversions
        .roundDisplayAmount(toBigNumber('1.019'), UNSCALED_PID)
        .toFixed(),
    ).toBe('1.01');
  });

  it('acts as a safe no-op when marketsData is undefined', () => {
    const conversions = createDisplaySpaceConversions(undefined);
    const val = toBigNumber('12.345');
    expect(conversions.toDisplayPrice(val, PID)).toBe(val);
    expect(conversions.toRawAmount(val, PID)).toBe(val);
    expect(conversions.isValidPriceForIncrement('12.345', PID)).toBe(true);
    expect(conversions.isValidSizeForIncrement('12.345', PID)).toBe(true);
    expect(conversions.roundDisplayPrice(val, PID)).toBe(val);
    expect(conversions.roundDisplayAmount(val, PID)).toBe(val);
  });
});

describe('shared market mappers', () => {
  it('mapMarketToDisplay scales perp market fields across split ratios', () => {
    const raw = perpMarket();

    const tests: Array<{
      input: BigNumber.Value | undefined;
      expected: {
        priceIncrement: string;
        sizeIncrement: BigNumber;
        oraclePrice: string;
        cumulativeFundingLong: string;
        openInterest: BigNumber;
      };
    }> = [
      {
        input: 8,
        expected: {
          priceIncrement: '0.0125',
          sizeIncrement: addDecimals('0.08'),
          oraclePrice: '75',
          cumulativeFundingLong: '1.5',
          openInterest: toBigNumber(200),
        },
      },
      {
        input: 3,
        expected: {
          priceIncrement: '0.0333333',
          sizeIncrement: addDecimals('0.03'),
          oraclePrice: '200',
          cumulativeFundingLong: '4',
          openInterest: toBigNumber(75),
        },
      },
      {
        input: 1,
        expected: {
          priceIncrement: '0.1',
          sizeIncrement: addDecimals('0.01'),
          oraclePrice: '600',
          cumulativeFundingLong: '12',
          openInterest: toBigNumber(25),
        },
      },
      {
        input: '0.5',
        expected: {
          priceIncrement: '0.2',
          sizeIncrement: addDecimals('0.005'),
          oraclePrice: '1200',
          cumulativeFundingLong: '24',
          openInterest: toBigNumber('12.5'),
        },
      },
      {
        input: undefined,
        expected: {
          priceIncrement: '0.1',
          sizeIncrement: addDecimals('0.01'),
          oraclePrice: '600',
          cumulativeFundingLong: '12',
          openInterest: toBigNumber(25),
        },
      },
    ];

    for (const { input, expected } of tests) {
      const actual = mapMarketToDisplay(raw, marketsWithRate(input));

      expect(actual.priceIncrement.toFixed()).toBe(expected.priceIncrement);
      expect(actual.sizeIncrement.eq(expected.sizeIncrement)).toBe(true);
      expect(actual.rawPriceIncrement.eq(raw.priceIncrement)).toBe(true);
      expect(actual.rawSizeIncrement.eq(raw.sizeIncrement)).toBe(true);
      expect(actual.product.oraclePrice.toFixed()).toBe(expected.oraclePrice);
      expect(actual.product.cumulativeFundingLong.toFixed()).toBe(
        expected.cumulativeFundingLong,
      );
      expect(actual.product.openInterest.eq(expected.openInterest)).toBe(true);
    }
  });

  it('mapMarketToDisplay scales spot product fields and preserves raw increments', () => {
    const rawSpot = {
      productId: PID,
      type: ProductEngineType.SPOT,
      minSize: addDecimals('1'),
      priceIncrement: toBigNumber('0.1'),
      sizeIncrement: addDecimals('0.01'),
      product: {
        type: ProductEngineType.SPOT,
        productId: PID,
        oraclePrice: toBigNumber(600),
        totalDeposited: addDecimals('100'),
        totalBorrowed: addDecimals('25'),
      },
    } as SpotMarket;

    const actual = mapMarketToDisplay(rawSpot, marketsWithRate(2));
    expect(actual.priceIncrement.toFixed()).toBe('0.05');
    expect(actual.sizeIncrement.eq(addDecimals('0.02'))).toBe(true);
    expect(actual.rawPriceIncrement.eq(rawSpot.priceIncrement)).toBe(true);
    expect(actual.rawSizeIncrement.eq(rawSpot.sizeIncrement)).toBe(true);
    expect(actual.product.oraclePrice.toFixed()).toBe('300');
    expect(actual.product.totalDeposited.eq(addDecimals('200'))).toBe(true);
    expect(actual.product.totalBorrowed.eq(addDecimals('50'))).toBe(true);
  });
});

describe('engine display-space mappers', () => {
  it('mapEngineMarketPriceToDisplay handles empty-book sentinels, splits, and BBO history samples', () => {
    const tests: Array<{
      input: [EngineMarketPrice, WithDisplaySpaceExchangeRates];
      expected: {
        bid: BigNumber;
        ask: BigNumber;
        safeBid: BigNumber | undefined;
        safeAsk: BigNumber | undefined;
        safeMidPrice: BigNumber | undefined;
      };
    }> = [
      {
        input: [
          { productId: PID, bid: EMPTY_BID_PRICE, ask: EMPTY_ASK_PRICE },
          marketsWithRate(8),
        ],
        expected: {
          bid: EMPTY_BID_PRICE,
          ask: EMPTY_ASK_PRICE,
          safeBid: undefined,
          safeAsk: undefined,
          safeMidPrice: undefined,
        },
      },
      {
        input: [
          { productId: PID, bid: toBigNumber(800), ask: toBigNumber(808) },
          marketsWithRate(8),
        ],
        expected: {
          bid: toBigNumber(100),
          ask: toBigNumber(101),
          safeBid: toBigNumber(100),
          safeAsk: toBigNumber(101),
          safeMidPrice: toBigNumber('100.5'),
        },
      },
      {
        input: [
          { productId: PID, bid: toBigNumber(50), ask: toBigNumber(52) },
          marketsWithRate('0.5'),
        ],
        expected: {
          bid: toBigNumber(100),
          ask: toBigNumber(104),
          safeBid: toBigNumber(100),
          safeAsk: toBigNumber(104),
          safeMidPrice: toBigNumber(102),
        },
      },
      {
        input: [
          {
            productId: UNSCALED_PID,
            bid: toBigNumber(800),
            ask: toBigNumber(808),
          },
          marketsWithRate(8),
        ],
        expected: {
          bid: toBigNumber(800),
          ask: toBigNumber(808),
          safeBid: toBigNumber(800),
          safeAsk: toBigNumber(808),
          safeMidPrice: toBigNumber(804),
        },
      },
    ];

    for (const { input, expected } of tests) {
      const actual = mapEngineMarketPriceToDisplay(...input);
      const latest = getSafeMarketPrices(actual);

      expect(actual.bid).toEqual(expected.bid);
      expect(actual.ask).toEqual(expected.ask);
      expect(latest.safeBid).toEqual(expected.safeBid);
      expect(latest.safeAsk).toEqual(expected.safeAsk);
      expect(latest.safeMidPrice).toEqual(expected.safeMidPrice);
    }

    // EngineBboHistorySample preserves timestamp and empty-book sentinels
    const sample: EngineBboHistorySample = {
      productId: PID,
      timestamp: 1700000000000,
      bid: toBigNumber(800),
      ask: EMPTY_ASK_PRICE,
    };
    const mappedSample: EngineBboHistorySample = mapEngineMarketPriceToDisplay(
      sample,
      marketsWithRate(8),
    );
    expect(mappedSample.timestamp).toBe(1700000000000);
    expect(mappedSample.bid.toFixed()).toBe('100');
    expect(mappedSample.ask).toEqual(EMPTY_ASK_PRICE);
  });

  it('mapEngineSubaccountSummaryToDisplay and mapSubaccountIsolatedPositionToDisplay scale balances', () => {
    const markets = marketsWithRate(8);
    const rawSpotBalance = {
      type: ProductEngineType.SPOT,
      productId: PID,
      amount: addDecimals('10'),
      oraclePrice: toBigNumber(800),
      totalDeposited: addDecimals('100'),
      totalBorrowed: addDecimals('20'),
    } as SpotBalanceWithProduct;
    const rawPerpBalance = {
      type: ProductEngineType.PERP,
      productId: PID,
      amount: addDecimals('2'),
      oraclePrice: toBigNumber(800),
      openInterest: addDecimals('50'),
      cumulativeFundingLong: toBigNumber(16),
      cumulativeFundingShort: toBigNumber(32),
    } as PerpBalanceWithProduct;
    const rawQuoteBalance = {
      type: ProductEngineType.SPOT,
      productId: UNSCALED_PID,
      amount: addDecimals('500'),
      oraclePrice: toBigNumber(1),
      totalDeposited: addDecimals('1000'),
      totalBorrowed: addDecimals('100'),
    } as SpotBalanceWithProduct;

    const summary = mapEngineSubaccountSummaryToDisplay(
      {
        balances: [rawSpotBalance, rawPerpBalance, rawQuoteBalance],
        preState: {
          balances: [rawPerpBalance],
        },
      } as GetEngineSubaccountSummaryResponse,
      markets,
    );

    const spot = summary.balances[0] as SpotBalanceWithProduct;
    expect(spot.amount.eq(addDecimals('80'))).toBe(true);
    expect(spot.oraclePrice.toFixed()).toBe('100');
    expect(spot.totalDeposited.eq(addDecimals('800'))).toBe(true);
    expect(spot.totalBorrowed.eq(addDecimals('160'))).toBe(true);

    const perp = summary.balances[1] as PerpBalanceWithProduct;
    expect(perp.amount.eq(addDecimals('16'))).toBe(true);
    expect(perp.oraclePrice.toFixed()).toBe('100');
    expect(perp.openInterest.eq(addDecimals('400'))).toBe(true);
    expect(perp.cumulativeFundingLong.toFixed()).toBe('2');
    expect(perp.cumulativeFundingShort.toFixed()).toBe('4');

    expect(summary.balances[2]).toBe(rawQuoteBalance);

    const prePerp = summary.preState?.balances[0] as PerpBalanceWithProduct;
    expect(prePerp.amount.eq(addDecimals('16'))).toBe(true);
    expect(prePerp.openInterest.eq(addDecimals('400'))).toBe(true);

    const isolated = mapSubaccountIsolatedPositionToDisplay(
      {
        baseBalance: rawPerpBalance,
        quoteBalance: rawQuoteBalance,
      } as SubaccountIsolatedPosition,
      markets,
    );
    expect(isolated.baseBalance.amount.eq(addDecimals('16'))).toBe(true);
    expect(isolated.baseBalance.openInterest.eq(addDecimals('400'))).toBe(true);
    expect(isolated.quoteBalance).toBe(rawQuoteBalance);
  });

  it('engine liquidity and WebSocket mappers scale prices and amounts', () => {
    const tick: EnginePriceTickLiquidity = {
      price: toBigNumber(800),
      liquidity: addDecimals('2'),
    };
    const tradeEvent = {
      type: 'trade',
      product_id: PID,
      timestamp: '1700000000000000000',
      price: addDecimals('800').toFixed(),
      taker_qty: addDecimals('2').toFixed(),
      maker_qty: addDecimals('2').toFixed(),
      is_taker_buyer: true,
    } as EngineServerSubscriptionTradeEvent;
    const candleEvent: EngineServerSubscriptionLatestCandlestickEvent = {
      type: 'latest_candlestick',
      product_id: PID,
      timestamp: '1700000000',
      granularity: 60,
      open_x18: addDecimals('800').toFixed(),
      high_x18: addDecimals('880').toFixed(),
      low_x18: addDecimals('720').toFixed(),
      close_x18: addDecimals('840').toFixed(),
      volume: addDecimals('5').toFixed(),
    };

    const markets = marketsWithRate(8);

    const actualTick = mapEnginePriceTickLiquidityToDisplay(tick, markets, PID);
    expect(actualTick.price.toFixed()).toBe('100');
    expect(actualTick.liquidity.toFixed()).toBe(addDecimals('16').toFixed());

    const liquidity = mapEngineMarketLiquidityToDisplay(
      {
        productId: PID,
        bids: [{ price: toBigNumber(800), liquidity: addDecimals('2') }],
        asks: [{ price: toBigNumber(808), liquidity: addDecimals('3') }],
      } as GetEngineMarketLiquidityResponse,
      markets,
    );
    expect(liquidity.bids[0].price.toFixed()).toBe('100');
    expect(liquidity.bids[0].liquidity.eq(addDecimals('16'))).toBe(true);
    expect(liquidity.asks[0].price.toFixed()).toBe('101');
    expect(liquidity.asks[0].liquidity.eq(addDecimals('24'))).toBe(true);

    const actualTrade = mapEngineServerSubscriptionTradeEventToDisplay(
      tradeEvent,
      markets,
    );
    expect(actualTrade.price).toBe(addDecimals('100').toFixed());
    expect(actualTrade.taker_qty).toBe(addDecimals('16').toFixed());
    expect(actualTrade.maker_qty).toBe(addDecimals('16').toFixed());

    const actualCandle =
      mapEngineServerSubscriptionLatestCandlestickEventToDisplay(
        candleEvent,
        markets,
      );
    expect(actualCandle.open_x18).toBe(addDecimals('100').toFixed());
    expect(actualCandle.high_x18).toBe(addDecimals('110').toFixed());
    expect(actualCandle.low_x18).toBe(addDecimals('90').toFixed());
    expect(actualCandle.close_x18).toBe(addDecimals('105').toFixed());
    expect(actualCandle.volume).toBe(addDecimals('40').toFixed());

    // Unscaled preserves reference
    const unscaledMarkets = marketsWithRate(undefined);
    expect(
      mapEnginePriceTickLiquidityToDisplay(tick, unscaledMarkets, PID),
    ).toBe(tick);
    expect(
      mapEngineServerSubscriptionTradeEventToDisplay(
        tradeEvent,
        unscaledMarkets,
      ),
    ).toBe(tradeEvent);
    expect(
      mapEngineServerSubscriptionLatestCandlestickEventToDisplay(
        candleEvent,
        unscaledMarkets,
      ),
    ).toBe(candleEvent);
  });
});

describe('order, trigger, and indexer display-space mappers', () => {
  it('order mappers preserve the 1e27 entire-position TP/SL marker', () => {
    const markets = marketsWithRate(8);
    const entirePositionAmount = TPSL_MAX_ORDER_SIZE_WITH_DECIMALS;
    const negEntirePositionAmount = entirePositionAmount.negated();
    const rawFill = addDecimals('2');
    const displayFill = addDecimals('16');
    const balances = { base: { amount: addDecimals('5') } };

    const tests: Array<{
      input: { amount: BigNumber };
      expected: { amount: BigNumber; filled: BigNumber };
    }> = [
      {
        input: { amount: entirePositionAmount },
        expected: { amount: entirePositionAmount, filled: displayFill },
      },
      {
        input: { amount: negEntirePositionAmount },
        expected: { amount: negEntirePositionAmount, filled: displayFill },
      },
      {
        input: { amount: addDecimals('3') },
        expected: { amount: addDecimals('24'), filled: displayFill },
      },
    ];

    for (const { input, expected } of tests) {
      const signedRawFill = input.amount.isNegative()
        ? rawFill.negated()
        : rawFill;
      const engineOrder = mapEngineOrderToDisplay(
        {
          productId: PID,
          price: toBigNumber(800),
          totalAmount: input.amount,
          unfilledAmount: input.amount.minus(signedRawFill),
        } as EngineOrder,
        markets,
      );
      expect(engineOrder.totalAmount.eq(expected.amount)).toBe(true);
      expect(
        engineOrder.totalAmount
          .minus(engineOrder.unfilledAmount)
          .abs()
          .eq(expected.filled),
      ).toBe(true);

      const triggerOrder = mapTriggerOrderInfoToDisplay(
        {
          order: {
            productId: PID,
            price: toBigNumber(800),
            amount: input.amount,
            triggerCriteria: {
              type: 'price',
              criteria: { triggerPrice: '800' },
            },
          },
        } as TriggerOrderInfo,
        markets,
      );
      expect(triggerOrder.order.amount.eq(expected.amount)).toBe(true);

      const indexerOrder = mapIndexerOrderToDisplay(
        {
          productId: PID,
          price: toBigNumber(800),
          amount: input.amount,
          baseFilled: rawFill,
          closedAmount: rawFill,
          preBalances: balances,
          postBalances: balances,
        } as IndexerOrder,
        markets,
      );
      expect(indexerOrder.amount.eq(expected.amount)).toBe(true);
      expect(indexerOrder.baseFilled.eq(expected.filled)).toBe(true);

      const matchEvent = mapIndexerMatchEventToDisplay(
        {
          productId: PID,
          order: { priceX18: '800e18', amount: input.amount.toFixed() },
          baseFilled: rawFill,
          cumulativeBaseFilled: rawFill,
          closedAmount: rawFill,
          preBalances: balances,
          postBalances: balances,
        } as IndexerMatchEvent,
        markets,
      );
      expect(toBigNumber(matchEvent.order.amount).eq(expected.amount)).toBe(
        true,
      );
      expect(matchEvent.baseFilled.eq(expected.filled)).toBe(true);

      expect(
        scaleOrderAmountToRaw(expected.amount, toBigNumber(8)).eq(input.amount),
      ).toBe(true);
    }
  });

  it('mapTriggerOrderInfoToDisplay scales price and TWAP criteria while keeping serverOrder raw', () => {
    const markets = marketsWithRate(8);
    const rawServerOrder = {
      order: {
        priceX18: addDecimals('800').toFixed(),
        amount: addDecimals('2').toFixed(),
      },
    } as TriggerOrderInfo['serverOrder'];

    const priceTrigger = mapTriggerOrderInfoToDisplay(
      {
        order: {
          productId: PID,
          price: toBigNumber(800),
          amount: addDecimals('2'),
          triggerCriteria: {
            type: 'price',
            criteria: { triggerPrice: '720' },
          },
        },
        serverOrder: rawServerOrder,
      } as TriggerOrderInfo,
      markets,
    );
    expect(priceTrigger.order.price.toFixed()).toBe('100');
    expect(priceTrigger.order.amount.eq(addDecimals('16'))).toBe(true);
    expect(
      priceTrigger.order.triggerCriteria.type === 'price'
        ? priceTrigger.order.triggerCriteria.criteria.triggerPrice
        : undefined,
    ).toBe('90');
    expect(priceTrigger.serverOrder).toBe(rawServerOrder);

    const twapTrigger = mapTriggerOrderInfoToDisplay(
      {
        order: {
          productId: PID,
          price: toBigNumber(800),
          amount: addDecimals('6'),
          triggerCriteria: {
            type: 'time',
            criteria: {
              interval: 60,
              amounts: [addDecimals('2').toFixed(), addDecimals('4').toFixed()],
            },
          },
        },
        serverOrder: rawServerOrder,
      } as TriggerOrderInfo,
      markets,
    );
    expect(twapTrigger.order.amount.eq(addDecimals('48'))).toBe(true);
    expect(
      twapTrigger.order.triggerCriteria.type === 'time'
        ? twapTrigger.order.triggerCriteria.criteria.amounts
        : undefined,
    ).toEqual([addDecimals('16').toFixed(), addDecimals('32').toFixed()]);
    expect(twapTrigger.serverOrder).toBe(rawServerOrder);
  });

  it('payment mappers scale spot interest but leave perp funding unscaled', () => {
    const payment = {
      productId: PID,
      paymentAmount: addDecimals('2'),
      balanceAmount: addDecimals('10'),
      oraclePrice: toBigNumber(800),
    } as IndexerProductPayment;

    const spotInterest = mapIndexerSpotInterestPaymentToDisplay(
      payment,
      marketsWithRate(8),
    );
    expect(spotInterest.paymentAmount.eq(addDecimals('16'))).toBe(true);
    expect(spotInterest.balanceAmount.eq(addDecimals('80'))).toBe(true);
    expect(spotInterest.oraclePrice.toFixed()).toBe('100');

    const perpFunding = mapIndexerPerpFundingPaymentToDisplay(
      payment,
      marketsWithRate(8),
    );
    expect(perpFunding.paymentAmount.eq(addDecimals('2'))).toBe(true);
    expect(perpFunding.balanceAmount.eq(addDecimals('80'))).toBe(true);
    expect(perpFunding.oraclePrice.toFixed()).toBe('100');

    expect(
      mapIndexerSpotInterestPaymentToDisplay(
        payment,
        marketsWithRate(undefined),
      ),
    ).toBe(payment);
  });

  it('nested indexer snapshot, liquidation, and settlement mappers scale all nested fields', () => {
    const markets = marketsWithRate(8);
    const rawMarket = perpMarket();
    const rawState = {
      preBalance: { productId: PID, amount: addDecimals('2') },
      postBalance: { productId: PID, amount: addDecimals('5') },
      market: rawMarket,
    };
    const rawIndexerEvent = {
      productId: PID,
      state: rawState,
      trackedVars: {
        netInterestUnrealized: addDecimals('1'),
        netInterestCumulative: addDecimals('3'),
      },
    };
    const rawQuoteEvent = {
      productId: UNSCALED_PID,
      state: {
        preBalance: { productId: UNSCALED_PID, amount: addDecimals('100') },
        postBalance: { productId: UNSCALED_PID, amount: addDecimals('90') },
        market: { ...rawMarket, productId: UNSCALED_PID },
      },
      trackedVars: {
        netInterestUnrealized: addDecimals('0'),
        netInterestCumulative: addDecimals('0'),
      },
    } as unknown as IndexerLiquidationEvent['quote']['indexerEvent'];

    const snapshot = mapIndexerSubaccountSnapshotToDisplay(
      { balances: [rawIndexerEvent] } as unknown as IndexerSubaccountSnapshot,
      markets,
    );
    const bal = snapshot.balances[0];
    expect(bal.state.preBalance.amount.eq(addDecimals('16'))).toBe(true);
    expect(bal.state.postBalance.amount.eq(addDecimals('40'))).toBe(true);
    expect(bal.state.market.product.oraclePrice.toFixed()).toBe('75');
    expect(bal.trackedVars.netInterestUnrealized.eq(addDecimals('8'))).toBe(
      true,
    );
    expect(bal.trackedVars.netInterestCumulative.eq(addDecimals('24'))).toBe(
      true,
    );

    const liquidation = mapIndexerLiquidationEventToDisplay(
      {
        perp: {
          amountLiquidated: addDecimals('4'),
          indexerEvent: rawIndexerEvent,
        },
        spot: undefined,
        quote: { indexerEvent: rawQuoteEvent },
      } as unknown as IndexerLiquidationEvent,
      markets,
    );
    expect(liquidation.perp?.amountLiquidated.eq(addDecimals('32'))).toBe(true);
    expect(
      liquidation.perp?.indexerEvent.state.postBalance.amount.eq(
        addDecimals('40'),
      ),
    ).toBe(true);
    expect(liquidation.spot).toBeUndefined();
    expect(liquidation.quote.indexerEvent).toBe(rawQuoteEvent);

    const settlement = mapIndexerSettlementEventToDisplay(
      { snapshot: rawState } as unknown as IndexerSettlementEvent,
      markets,
    );
    expect(settlement.snapshot.preBalance.amount.eq(addDecimals('16'))).toBe(
      true,
    );
    expect(settlement.snapshot.market.product.oraclePrice.toFixed()).toBe('75');
  });

  it('flat indexer mappers scale candlesticks, oracle/perp prices, and positions', () => {
    const markets = marketsWithRate(8);

    const candle = mapIndexerCandlestickToDisplay(
      {
        open: toBigNumber(800),
        high: toBigNumber(880),
        low: toBigNumber(720),
        close: toBigNumber(840),
        volume: addDecimals('5'),
      } as Candlestick,
      markets,
      PID,
    );
    expect(candle.open.toFixed()).toBe('100');
    expect(candle.high.toFixed()).toBe('110');
    expect(candle.low.toFixed()).toBe('90');
    expect(candle.close.toFixed()).toBe('105');
    expect(candle.volume.eq(addDecimals('40'))).toBe(true);

    const oracle = mapIndexerOraclePriceToDisplay(
      { productId: PID, oraclePrice: toBigNumber(800) } as IndexerOraclePrice,
      markets,
    );
    expect(oracle.oraclePrice.toFixed()).toBe('100');

    const perpPrices = mapIndexerPerpPricesToDisplay(
      {
        productId: PID,
        indexPrice: toBigNumber(800),
        markPrice: toBigNumber(808),
      } as IndexerPerpPrices,
      markets,
    );
    expect(perpPrices.indexPrice.toFixed()).toBe('100');
    expect(perpPrices.markPrice.toFixed()).toBe('101');

    const position = mapIndexerPositionToDisplay(
      {
        productId: PID,
        amount: addDecimals('2'),
        maxAmount: addDecimals('5'),
        totalOpenAmount: addDecimals('6'),
        totalCloseAmount: addDecimals('4'),
        liquidatedAmount: addDecimals('1'),
        netInterestPayment: addDecimals('2'),
        averageEntryPrice: toBigNumber(800),
        averageExitPrice: toBigNumber(840),
      } as IndexerPosition,
      markets,
    );
    expect(position.amount.eq(addDecimals('16'))).toBe(true);
    expect(position.maxAmount.eq(addDecimals('40'))).toBe(true);
    expect(position.totalOpenAmount.eq(addDecimals('48'))).toBe(true);
    expect(position.totalCloseAmount.eq(addDecimals('32'))).toBe(true);
    expect(position.liquidatedAmount.eq(addDecimals('8'))).toBe(true);
    expect(position.netInterestPayment.eq(addDecimals('16'))).toBe(true);
    expect(position.averageEntryPrice.toFixed()).toBe('100');
    expect(position.averageExitPrice.toFixed()).toBe('105');
  });

  it('unscaled single-item mappers return original object reference', () => {
    const markets = marketsWithRate(8);
    const order = { productId: UNSCALED_PID } as EngineOrder;
    const price = { productId: UNSCALED_PID } as EngineMarketPrice;
    const payment = { productId: UNSCALED_PID } as IndexerProductPayment;
    const trade = { productId: UNSCALED_PID } as MobileFeedTrade;

    expect(mapEngineOrderToDisplay(order, markets)).toBe(order);
    expect(mapEngineMarketPriceToDisplay(price, markets)).toBe(price);
    expect(mapIndexerSpotInterestPaymentToDisplay(payment, markets)).toBe(
      payment,
    );
    expect(mapIndexerPerpFundingPaymentToDisplay(payment, markets)).toBe(
      payment,
    );
    expect(mapMobileFeedTradeToDisplay(trade, markets)).toBe(trade);
  });
});

describe('mobile display-space mappers', () => {
  const markets = marketsWithRate(8);

  const makePositionCard = (productId: number): MobileSocialFeedPositionCard =>
    ({
      productId,
      positionId: `pos-${productId}`,
      entryPrice: toBigNumber(800),
      quantity: addDecimals('2'),
      notional: addDecimals('1600'),
      pnl: { amount: addDecimals('50') },
    }) as unknown as MobileSocialFeedPositionCard;

  it('mapMobileFeedTradeToDisplay scales quantity and averagePrice', () => {
    const trade = {
      productId: PID,
      quantity: 2,
      averagePrice: 800,
    } as MobileFeedTrade;

    const scaled = mapMobileFeedTradeToDisplay(trade, markets);
    expect(scaled.quantity).toBe(16);
    expect(scaled.averagePrice).toBe(100);

    expect(mapMobileFeedTradeToDisplay(trade, marketsWithRate(undefined))).toBe(
      trade,
    );
  });

  it('mapMobileSocialFeedPositionPatchToDisplay and Card/HistoryCard preserve omitted vs null exit price', () => {
    const patchWithOmittedExit = {
      positionId: 'pos-1',
      entryPrice: toBigNumber(800),
      quantity: addDecimals('2'),
      notional: addDecimals('1600'),
      currentPosition: {
        estimatedLiquidationPrice: toBigNumber(400),
        fundingPnl: addDecimals('-5'),
      },
    } as unknown as MobileSocialFeedPositionPatch;

    const mappedPatch = mapMobileSocialFeedPositionPatchToDisplay(
      patchWithOmittedExit,
      markets,
      PID,
    );
    expect(mappedPatch.entryPrice?.toFixed()).toBe('100');
    expect(mappedPatch.quantity.eq(addDecimals('16'))).toBe(true);
    expect(mappedPatch.notional.eq(addDecimals('1600'))).toBe(true);
    expect(
      mappedPatch.currentPosition?.estimatedLiquidationPrice?.toFixed(),
    ).toBe('50');
    expect(mappedPatch.currentPosition?.fundingPnl?.eq(addDecimals('-5'))).toBe(
      true,
    );
    expect('averageExitPrice' in (mappedPatch.currentPosition ?? {})).toBe(
      false,
    );

    const historyCard = {
      ...makePositionCard(PID),
      averageExitPrice: toBigNumber(880),
      estimatedLiquidationPrice: toBigNumber(400),
      fundingPnl: addDecimals('-5'),
    } as unknown as MobileSocialFeedPositionHistoryCard;

    const mappedHistoryCard = mapMobileSocialFeedPositionHistoryCardToDisplay(
      historyCard,
      markets,
    );
    expect(mappedHistoryCard.entryPrice?.toFixed()).toBe('100');
    expect(mappedHistoryCard.quantity.eq(addDecimals('16'))).toBe(true);
    expect(mappedHistoryCard.averageExitPrice?.toFixed()).toBe('110');
    expect(mappedHistoryCard.estimatedLiquidationPrice?.toFixed()).toBe('50');
    expect(mappedHistoryCard.fundingPnl?.eq(addDecimals('-5'))).toBe(true);

    // Null prices stay null
    const nullCard = {
      ...makePositionCard(PID),
      entryPrice: null,
    } as MobileSocialFeedPositionCard;
    expect(
      mapMobileSocialFeedPositionCardToDisplay(nullCard, markets).entryPrice,
    ).toBeNull();
  });

  it('mapMobileSocialFeedTradeRowToDisplay handles both size-change and liquidation rows', () => {
    const sizeRow = {
      kind: 'trade_row',
      action: 'opened',
      market: { productId: PID },
      quantity: addDecimals('2'),
      averagePrice: toBigNumber(800),
      notional: addDecimals('1600'),
    } as unknown as MobileSocialFeedTradeRow;

    const mappedSizeRow = mapMobileSocialFeedTradeRowToDisplay(
      sizeRow,
      markets,
    );
    expect(mappedSizeRow.quantity.eq(addDecimals('16'))).toBe(true);
    expect(mappedSizeRow.averagePrice?.toFixed()).toBe('100');
    expect(mappedSizeRow.notional?.eq(addDecimals('1600'))).toBe(true);

    const liqRow = {
      kind: 'trade_row',
      action: 'liquidated',
      market: { productId: PID },
      quantity: addDecimals('2'),
      averagePrice: null,
      notional: addDecimals('1500'),
      entryPrice: toBigNumber(800),
      liquidationOraclePrice: toBigNumber(760),
      liquidationExecutionPrice: toBigNumber(752),
      realizedPnlDelta: addDecimals('-96'),
    } as unknown as MobileSocialFeedTradeRow;

    const mappedLiqRow = mapMobileSocialFeedTradeRowToDisplay(liqRow, markets);
    expect(mappedLiqRow.quantity.eq(addDecimals('16'))).toBe(true);
    expect(mappedLiqRow.averagePrice).toBeNull();
    if (mappedLiqRow.action === 'liquidated') {
      expect(mappedLiqRow.entryPrice?.toFixed()).toBe('100');
      expect(mappedLiqRow.liquidationOraclePrice?.toFixed()).toBe('95');
      expect(mappedLiqRow.liquidationExecutionPrice?.toFixed()).toBe('94');
      expect(mappedLiqRow.realizedPnlDelta?.eq(addDecimals('-96'))).toBe(true);
    }
  });

  it('mapMobileSocialFeedItemToDisplay and ThreadGroup scale cross-market attached positions and preserve unscaled refs', () => {
    const scaledReply = {
      kind: 'reply',
      attachedPosition: makePositionCard(PID),
    } as unknown as MobileSocialFeedReply;
    const unscaledReply = {
      kind: 'reply',
      attachedPosition: makePositionCard(UNSCALED_PID),
    } as unknown as MobileSocialFeedReply;

    // Unscaled post with a reply attaching a scaled position must still scale that reply
    const postPosition = makePositionCard(UNSCALED_PID);
    const postWithCrossMarketReply = {
      kind: 'post',
      position: postPosition,
      commentPreview: { items: [scaledReply] },
    } as unknown as MobileSocialFeedItem;

    const mappedPost = mapMobileSocialFeedItemToDisplay(
      postWithCrossMarketReply,
      markets,
    );
    if (mappedPost.kind === 'post') {
      expect(mappedPost.position).toBe(postPosition);
      expect(
        mappedPost.commentPreview.items[0].attachedPosition?.entryPrice?.toFixed(),
      ).toBe('100');
    }

    // Fully unscaled post returns exact same reference
    const fullyUnscaledPost = {
      kind: 'post',
      position: makePositionCard(UNSCALED_PID),
      commentPreview: { items: [unscaledReply] },
    } as unknown as MobileSocialFeedItem;
    expect(mapMobileSocialFeedItemToDisplay(fullyUnscaledPost, markets)).toBe(
      fullyUnscaledPost,
    );

    // Tip with scaled reply attachment scales only the reply
    const tipWithScaledReply = {
      kind: 'tip',
      commentPreview: { items: [scaledReply] },
    } as unknown as MobileSocialFeedItem;
    const mappedTip = mapMobileSocialFeedItemToDisplay(
      tipWithScaledReply,
      markets,
    );
    if (mappedTip.kind === 'tip') {
      expect(
        mappedTip.commentPreview.items[0].attachedPosition?.quantity.eq(
          addDecimals('16'),
        ),
      ).toBe(true);
    }

    // Thread groups (reply and tip)
    const replyGroup = {
      kind: 'reply',
      attachedPosition: makePositionCard(PID),
      replies: [unscaledReply, scaledReply],
    } as unknown as MobileSocialFeedThreadGroup;
    const mappedGroup = mapMobileSocialFeedThreadGroupToDisplay(
      replyGroup,
      markets,
    );
    if (mappedGroup.kind === 'reply') {
      expect(mappedGroup.attachedPosition?.entryPrice?.toFixed()).toBe('100');
      expect(mappedGroup.replies[0]).toBe(unscaledReply);
      expect(
        mappedGroup.replies[1].attachedPosition?.entryPrice?.toFixed(),
      ).toBe('100');
    }
    expect(mapMobileSocialFeedReplyToDisplay(unscaledReply, markets)).toBe(
      unscaledReply,
    );

    // Tip groups must also scale their own preview replies
    const tipGroup = {
      kind: 'tip',
      commentPreview: { items: [scaledReply] },
      replies: [unscaledReply],
    } as unknown as MobileSocialFeedThreadGroup;
    const mappedTipGroup = mapMobileSocialFeedThreadGroupToDisplay(
      tipGroup,
      markets,
    );
    if (mappedTipGroup.kind === 'tip') {
      expect(
        mappedTipGroup.commentPreview.items[0].attachedPosition?.entryPrice?.toFixed(),
      ).toBe('100');
      expect(mappedTipGroup.replies[0]).toBe(unscaledReply);
    }
  });

  it('mapMobileSocialFeedItemPatchToDisplay preserves omitted keys vs explicit null and scales attachedPosition independently', () => {
    // Explicit null stays null; omitted key stays absent
    const patch = {
      itemId: 'item-1',
      quantity: addDecimals('2'),
      averagePrice: null,
      entryPrice: toBigNumber(800),
      liquidationOraclePrice: toBigNumber(760),
    } as unknown as MobileSocialFeedItemPatch;

    const mapped = mapMobileSocialFeedItemPatchToDisplay(patch, markets, PID);
    expect(mapped.quantity?.eq(addDecimals('16'))).toBe(true);
    expect(mapped.averagePrice).toBeNull();
    expect(mapped.entryPrice?.toFixed()).toBe('100');
    expect(mapped.liquidationOraclePrice?.toFixed()).toBe('95');
    expect('liquidationExecutionPrice' in mapped).toBe(false);

    // Patch on an unscaled item that attaches a scaled position still scales attachedPosition
    const replyPatch = {
      itemId: 'reply-1',
      attachedPosition: makePositionCard(PID),
    } as unknown as MobileSocialFeedItemPatch;
    const mappedReplyPatch = mapMobileSocialFeedItemPatchToDisplay(
      replyPatch,
      markets,
      undefined,
    );
    expect(mappedReplyPatch.attachedPosition?.entryPrice?.toFixed()).toBe(
      '100',
    );

    // No-op patch preserves reference
    const noopPatch = {
      itemId: 'item-2',
      averagePrice: null,
    } as unknown as MobileSocialFeedItemPatch;
    expect(mapMobileSocialFeedItemPatchToDisplay(noopPatch, markets, PID)).toBe(
      noopPatch,
    );
  });

  it('maps position history, actions, chart, and publishable positions', () => {
    const rawAction = {
      id: 'act-1',
      quantityBefore: addDecimals('1'),
      quantityAfter: addDecimals('3'),
      executedQuantity: addDecimals('2'),
      executedNotional: addDecimals('1600'),
      averagePrice: toBigNumber(800),
      entryPriceBefore: toBigNumber(720),
      liquidationOraclePrice: null,
    } as unknown as MobileSocialFeedPositionAction;

    const mappedAction = mapMobileSocialFeedPositionActionToDisplay(
      rawAction,
      markets,
      PID,
    );
    expect(mappedAction.quantityBefore.eq(addDecimals('8'))).toBe(true);
    expect(mappedAction.quantityAfter.eq(addDecimals('24'))).toBe(true);
    expect(mappedAction.executedQuantity.eq(addDecimals('16'))).toBe(true);
    expect(mappedAction.executedNotional?.eq(addDecimals('1600'))).toBe(true);
    expect(mappedAction.averagePrice?.toFixed()).toBe('100');
    expect(mappedAction.entryPriceBefore?.toFixed()).toBe('90');
    expect(mappedAction.liquidationOraclePrice).toBeNull();

    const rawHistory = {
      position: {
        ...makePositionCard(PID),
        averageExitPrice: toBigNumber(880),
        estimatedLiquidationPrice: toBigNumber(400),
      },
      timeline: [
        {
          kind: 'action',
          action: rawAction,
          relatedTake: {
            kind: 'trade_card',
            position: makePositionCard(PID),
            commentPreview: { items: [] },
          },
        },
        {
          kind: 'take',
          item: {
            kind: 'post',
            position: makePositionCard(PID),
            commentPreview: { items: [] },
          },
        },
      ],
    } as unknown as MobileSocialFeedPositionHistory;

    const mappedHistory = mapMobileSocialFeedPositionHistoryToDisplay(
      rawHistory,
      markets,
    );
    expect(mappedHistory.position.entryPrice?.toFixed()).toBe('100');
    expect(mappedHistory.position.averageExitPrice?.toFixed()).toBe('110');
    const firstEntry = mappedHistory.timeline[0];
    if (firstEntry.kind === 'action') {
      expect(firstEntry.action.executedQuantity.eq(addDecimals('16'))).toBe(
        true,
      );
      expect(firstEntry.relatedTake?.position.entryPrice?.toFixed()).toBe(
        '100',
      );
    }
    const secondEntry = mappedHistory.timeline[1];
    if (secondEntry.kind === 'take') {
      expect(secondEntry.item.position.entryPrice?.toFixed()).toBe('100');
    }

    const rawChart = {
      candles: [
        {
          timestampMs: 1700000000000,
          open: toBigNumber(800),
          high: toBigNumber(880),
          low: toBigNumber(720),
          close: toBigNumber(840),
          volume: addDecimals('5'),
        },
      ],
      actionMarkers: [
        { actionId: 'a1', price: toBigNumber(800) },
        { actionId: 'a2', price: null },
      ],
      estimatedLiquidationLine: { price: toBigNumber(400), asOfMs: 1 },
    } as unknown as MobileSocialFeedPositionChart;

    const mappedChart = mapMobileSocialFeedPositionChartToDisplay(
      rawChart,
      markets,
      PID,
    );
    expect(mappedChart.candles[0].open.toFixed()).toBe('100');
    expect(mappedChart.candles[0].high.toFixed()).toBe('110');
    expect(mappedChart.candles[0].low.toFixed()).toBe('90');
    expect(mappedChart.candles[0].close.toFixed()).toBe('105');
    expect(mappedChart.candles[0].volume.eq(addDecimals('40'))).toBe(true);
    expect(mappedChart.actionMarkers[0].price?.toFixed()).toBe('100');
    expect(mappedChart.actionMarkers[1].price).toBeNull();
    expect(mappedChart.estimatedLiquidationLine?.price.toFixed()).toBe('50');
    expect(
      mapMobileSocialFeedPositionChartToDisplay(
        rawChart,
        markets,
        UNSCALED_PID,
      ),
    ).toBe(rawChart);

    const publishable = {
      position: makePositionCard(PID),
      canPublish: true,
    } as unknown as MobileSocialFeedPublishablePosition;
    expect(
      mapMobileSocialFeedPublishablePositionToDisplay(
        publishable,
        markets,
      ).position.entryPrice?.toFixed(),
    ).toBe('100');
  });
});

describe('nuanze display-space mappers', () => {
  const markets = marketsWithRate(8);

  it('scales amount and entryPrice while leaving quote USD fields untouched', () => {
    const rawMarketPosition = {
      symbol: 'SNDK-PERP',
      amount: toBigNumber('-2.5'),
      entryPrice: toBigNumber(800),
      liquidationPrice: toBigNumber(1200),
      notional: toBigNumber(2000),
      upnl: toBigNumber(100),
      margin: toBigNumber(400),
    } as unknown as NuanzeMarketPosition;

    const mapped = mapNuanzeMarketPositionToDisplay(
      rawMarketPosition,
      markets,
      PID,
    );
    expect(mapped.amount.toFixed()).toBe('-20');
    expect(mapped.entryPrice?.toFixed()).toBe('100');
    expect(mapped.liquidationPrice?.toFixed()).toBe('150');
    expect(mapped.notional.toFixed()).toBe('2000');
    expect(mapped.upnl.toFixed()).toBe('100');
    expect(mapped.margin?.toFixed()).toBe('400');

    // Null entryPrice and liquidationPrice stay null
    const nullPrices = {
      ...rawMarketPosition,
      entryPrice: null,
      liquidationPrice: null,
    } as NuanzeMarketPosition;
    const mappedNullPrices = mapNuanzeMarketPositionToDisplay(
      nullPrices,
      markets,
      PID,
    );
    expect(mappedNullPrices.entryPrice).toBeNull();
    expect(mappedNullPrices.liquidationPrice).toBeNull();

    // OpenPosition uses embedded productId
    const rawOpenPosition = {
      ...rawMarketPosition,
      productId: PID,
    } as unknown as NuanzeOpenPosition;
    const mappedOpen = mapNuanzeOpenPositionToDisplay(rawOpenPosition, markets);
    expect(mappedOpen.amount.toFixed()).toBe('-20');
    expect(mappedOpen.entryPrice?.toFixed()).toBe('100');

    // Unscaled preserves reference
    expect(
      mapNuanzeMarketPositionToDisplay(
        rawMarketPosition,
        markets,
        UNSCALED_PID,
      ),
    ).toBe(rawMarketPosition);
  });

  it('maps Nuanze markets, wallet positions, trades, candles, and collateral flows', () => {
    const rawMarket = {
      productId: PID,
      symbol: 'wQQQx',
      ticker: 'QQQ',
      venue: 'spot',
      tradingStatus: 'live',
      priceIncrement: toBigNumber('0.08'),
      sizeIncrement: addDecimals('0.01'),
      minSize: addDecimals('5'),
      latest: {
        midPrice: toBigNumber(800),
        bidPrice: toBigNumber(792),
        askPrice: toBigNumber(808),
        volume24h: toBigNumber(50000),
        openInterest: toBigNumber(100000),
        priceChange24hPct: toBigNumber('1.5'),
        updatedAt: '2026-12-03T00:00:00Z',
      },
      skew: null,
      skewUpdatedAt: null,
      marketValue: null,
      updatedAt: '2026-12-03T00:00:00Z',
    } as NuanzeMarket;

    const mappedMarket = mapNuanzeMarketToDisplay(rawMarket, markets);
    expect(mappedMarket.priceIncrement.toFixed()).toBe('0.01');
    expect(mappedMarket.sizeIncrement.eq(addDecimals('0.08'))).toBe(true);
    expect(mappedMarket.rawPriceIncrement.toFixed()).toBe('0.08');
    expect(mappedMarket.rawSizeIncrement.eq(addDecimals('0.01'))).toBe(true);
    expect(mappedMarket.minSize.eq(addDecimals('5'))).toBe(true);
    expect(mappedMarket.latest?.midPrice?.toFixed()).toBe('100');
    expect(mappedMarket.latest?.bidPrice?.toFixed()).toBe('99');
    expect(mappedMarket.latest?.askPrice?.toFixed()).toBe('101');
    expect(mappedMarket.latest?.volume24h?.toFixed()).toBe('50000');
    expect(mappedMarket.latest?.openInterest?.toFixed()).toBe('100000');

    const mappedWalletPos = mapNuanzeWalletPositionToDisplay(
      {
        productId: PID,
        amount: toBigNumber(2),
        oraclePrice: toBigNumber(800),
        notional: toBigNumber(1600),
        unrealizedPnl: toBigNumber(50),
      } as unknown as NuanzeWalletPosition,
      markets,
    );
    expect(mappedWalletPos.amount.toFixed()).toBe('16');
    expect(mappedWalletPos.oraclePrice.toFixed()).toBe('100');
    expect(mappedWalletPos.notional.toFixed()).toBe('1600');
    expect(mappedWalletPos.unrealizedPnl.toFixed()).toBe('50');

    const mappedTrade = mapNuanzeTradeToDisplay(
      {
        productId: PID,
        price: toBigNumber(800),
        amount: toBigNumber('0.5'),
        notional: toBigNumber(400),
      } as unknown as NuanzeMarketTrade,
      markets,
    );
    expect(mappedTrade.price.toFixed()).toBe('100');
    expect(mappedTrade.amount.toFixed()).toBe('4');
    expect(mappedTrade.notional.toFixed()).toBe('400');

    const mappedCandle = mapNuanzeCandleToDisplay(
      {
        openTime: '2026-12-03T00:00:00Z',
        open: toBigNumber(800),
        high: toBigNumber(880),
        low: toBigNumber(720),
        close: toBigNumber(840),
        volume: addDecimals('3'),
        complete: true,
      },
      markets,
      PID,
    );
    expect(mappedCandle.open.toFixed()).toBe('100');
    expect(mappedCandle.high.toFixed()).toBe('110');
    expect(mappedCandle.low.toFixed()).toBe('90');
    expect(mappedCandle.close.toFixed()).toBe('105');
    expect(mappedCandle.volume.eq(addDecimals('24'))).toBe(true);

    const mappedFlow = mapNuanzeCollateralFlowToDisplay(
      {
        productId: PID,
        assetAmount: toBigNumber(2),
        oraclePrice: toBigNumber(800),
        usdValue: toBigNumber(1600),
      } as unknown as NuanzeCollateralFlow,
      markets,
    );
    expect(mappedFlow.assetAmount.toFixed()).toBe('16');
    expect(mappedFlow.oraclePrice?.toFixed()).toBe('100');
    expect(mappedFlow.usdValue?.toFixed()).toBe('1600');
  });
});

describe('additional engine WS, engine REST, and indexer display-space mappers', () => {
  const markets = marketsWithRate(8);

  it('maps all remaining engine WebSocket subscription events and dispatches via union mapper', () => {
    const bboEvent: EngineServerSubscriptionBestBidOfferEvent = {
      type: 'best_bid_offer',
      product_id: PID,
      timestamp: '1000',
      bid_price: addDecimals('800').toFixed(),
      bid_qty: addDecimals('2').toFixed(),
      ask_price: BigNumbers.MAX_I128.toFixed(),
      ask_qty: addDecimals('3').toFixed(),
    };
    const mappedBbo = mapEngineServerSubscriptionBestBidOfferEventToDisplay(
      bboEvent,
      markets,
    );
    expect(mappedBbo.bid_price).toBe(addDecimals('100').toFixed());
    expect(mappedBbo.ask_price).toBe(BigNumbers.MAX_I128.toFixed());
    expect(mappedBbo.bid_qty).toBe(addDecimals('16').toFixed());
    expect(mappedBbo.ask_qty).toBe(addDecimals('24').toFixed());

    const depthEvent: EngineServerSubscriptionBookDepthEvent = {
      type: 'book_depth',
      product_id: PID,
      last_max_timestamp: '1',
      min_timestamp: '1',
      max_timestamp: '2',
      bids: [[addDecimals('800').toFixed(), addDecimals('2').toFixed()]],
      asks: [[addDecimals('808').toFixed(), addDecimals('3').toFixed()]],
    };
    const mappedDepth = mapEngineServerSubscriptionBookDepthEventToDisplay(
      depthEvent,
      markets,
    );
    expect(mappedDepth.bids).toEqual([
      [addDecimals('100').toFixed(), addDecimals('16').toFixed()],
    ]);
    expect(mappedDepth.asks).toEqual([
      [addDecimals('101').toFixed(), addDecimals('24').toFixed()],
    ]);

    const allBboEvent: EngineServerSubscriptionAllBboEvent = {
      type: 'all_bbo',
      time: '1000',
      bbos: {
        [String(PID)]: {
          bid: addDecimals('800').toFixed(),
          ask: BigNumbers.MAX_I128.toFixed(),
        },
        [String(UNSCALED_PID)]: {
          bid: addDecimals('50000').toFixed(),
          ask: addDecimals('50010').toFixed(),
        },
      },
    };
    const mappedAllBbo = mapEngineServerSubscriptionAllBboEventToDisplay(
      allBboEvent,
      markets,
    );
    expect(mappedAllBbo.bbos[String(PID)].bid).toBe(
      addDecimals('100').toFixed(),
    );
    expect(mappedAllBbo.bbos[String(PID)].ask).toBe(
      BigNumbers.MAX_I128.toFixed(),
    );
    expect(mappedAllBbo.bbos[String(UNSCALED_PID)]).toBe(
      allBboEvent.bbos[String(UNSCALED_PID)],
    );

    // Empty-only all_bbo preserves reference
    const emptyAllBbo: EngineServerSubscriptionAllBboEvent = {
      type: 'all_bbo',
      time: '1000',
      bbos: {
        [String(PID)]: { bid: '0', ask: BigNumbers.MAX_I128.toFixed() },
      },
    };
    expect(
      mapEngineServerSubscriptionAllBboEventToDisplay(emptyAllBbo, markets),
    ).toBe(emptyAllBbo);

    // Normal fill
    const fillEvent: EngineServerSubscriptionFillEvent = {
      type: 'fill',
      product_id: PID,
      timestamp: '1000',
      subaccount: '0x0',
      order_digest: '0x1',
      price: addDecimals('800').toFixed(),
      filled_qty: addDecimals('1').toFixed(),
      remaining_qty: addDecimals('3').toFixed(),
      original_qty: addDecimals('4').toFixed(),
      is_taker: true,
      is_bid: true,
      fee: addDecimals('0.5').toFixed(),
      submission_idx: '1',
      appendix: '0',
    };
    const mappedFill = mapEngineServerSubscriptionFillEventToDisplay(
      fillEvent,
      markets,
    );
    expect(mappedFill.price).toBe(addDecimals('100').toFixed());
    expect(mappedFill.filled_qty).toBe(addDecimals('8').toFixed());
    expect(mappedFill.remaining_qty).toBe(addDecimals('24').toFixed());
    expect(mappedFill.original_qty).toBe(addDecimals('32').toFixed());
    expect(mappedFill.fee).toBe(addDecimals('0.5').toFixed());

    // Entire-position TP/SL fill preserves 1e27 marker and scales filled delta
    const tpslFill: EngineServerSubscriptionFillEvent = {
      ...fillEvent,
      original_qty: TPSL_MAX_ORDER_SIZE_WITH_DECIMALS.toFixed(),
      remaining_qty: TPSL_MAX_ORDER_SIZE_WITH_DECIMALS.minus(
        addDecimals('2'),
      ).toFixed(),
      filled_qty: addDecimals('2').toFixed(),
    };
    const mappedTpslFill = mapEngineServerSubscriptionFillEventToDisplay(
      tpslFill,
      markets,
    );
    expect(mappedTpslFill.original_qty).toBe(
      TPSL_MAX_ORDER_SIZE_WITH_DECIMALS.toFixed(),
    );
    expect(
      toBigNumber(mappedTpslFill.original_qty)
        .minus(mappedTpslFill.remaining_qty)
        .eq(addDecimals('16')),
    ).toBe(true);

    const posChange: EngineServerSubscriptionPositionChangeEvent = {
      type: 'position_change',
      product_id: PID,
      timestamp: '1000',
      subaccount: '0x0',
      amount: addDecimals('2').toFixed(),
      v_quote_amount: addDecimals('-1600').toFixed(),
      reason: 'match_orders',
      isolated: false,
    };
    const mappedPosChange =
      mapEngineServerSubscriptionPositionChangeEventToDisplay(
        posChange,
        markets,
      );
    expect(mappedPosChange.amount).toBe(addDecimals('16').toFixed());
    expect(mappedPosChange.v_quote_amount).toBe(addDecimals('-1600').toFixed());

    const orderUpdate: EngineServerSubscriptionOrderUpdateEvent = {
      type: 'order_update',
      product_id: PID,
      timestamp: '1000',
      digest: '0x1',
      amount: addDecimals('3').toFixed(),
      reason: 'placed',
    };
    expect(
      mapEngineServerSubscriptionOrderUpdateEventToDisplay(orderUpdate, markets)
        .amount,
    ).toBe(addDecimals('24').toFixed());
    expect(
      mapEngineServerSubscriptionOrderUpdateEventToDisplay(
        {
          ...orderUpdate,
          amount: TPSL_MAX_ORDER_SIZE_WITH_DECIMALS.toFixed(),
        },
        markets,
      ).amount,
    ).toBe(TPSL_MAX_ORDER_SIZE_WITH_DECIMALS.toFixed());

    const liqEvent: EngineServerSubscriptionLiquidationEvent = {
      type: 'liquidation',
      product_id: PID,
      product_ids: [PID],
      timestamp: '1000',
      liquidator: '0x1',
      liquidatee: '0x2',
      amount: addDecimals('-2').toFixed(),
      price: addDecimals('800').toFixed(),
    };
    const mappedLiq = mapEngineServerSubscriptionLiquidationEventToDisplay(
      liqEvent,
      markets,
    );
    expect(mappedLiq.amount).toBe(addDecimals('-16').toFixed());
    expect(mappedLiq.price).toBe(addDecimals('100').toFixed());

    const fundingPayment: EngineServerSubscriptionFundingPaymentEvent = {
      type: 'funding_payment',
      product_id: PID,
      timestamp: '1000',
      payment_amount: addDecimals('12').toFixed(),
      open_interest: addDecimals('50').toFixed(),
      cumulative_funding_long_x18: addDecimals('80').toFixed(),
      cumulative_funding_short_x18: addDecimals('-40').toFixed(),
      dt: '3600',
    };
    const mappedFunding =
      mapEngineServerSubscriptionFundingPaymentEventToDisplay(
        fundingPayment,
        markets,
      );
    expect(mappedFunding.payment_amount).toBe(addDecimals('12').toFixed());
    expect(mappedFunding.open_interest).toBe(addDecimals('400').toFixed());
    expect(mappedFunding.cumulative_funding_long_x18).toBe(
      addDecimals('10').toFixed(),
    );
    expect(mappedFunding.cumulative_funding_short_x18).toBe(
      addDecimals('-5').toFixed(),
    );

    // Union dispatcher handles all event types and passes funding_rate through
    const fundingRate: EngineServerSubscriptionFundingRateEvent = {
      type: 'funding_rate',
      product_id: PID,
      timestamp: '1000',
      funding_rate_x18: addDecimals('0.05').toFixed(),
      update_time: '1000',
    };
    expect(
      mapEngineServerSubscriptionEventToDisplay(fundingRate, markets),
    ).toBe(fundingRate);
    expect(
      mapEngineServerSubscriptionEventToDisplay(posChange, markets).amount,
    ).toBe(addDecimals('16').toFixed());
    expect(
      mapEngineServerSubscriptionEventToDisplay(allBboEvent, markets).bbos[
        String(PID)
      ].bid,
    ).toBe(addDecimals('100').toFixed());
  });

  it('maps EngineSymbol, maxWithdrawable, dynamicFeeQuote, and NlpPool', () => {
    const rawSymbol = {
      type: ProductEngineType.PERP,
      productId: PID,
      symbol: 'SNDK-PERP',
      priceIncrement: toBigNumber('0.08'),
      sizeIncrement: addDecimals('0.01'),
      minSize: addDecimals('5'),
      maxOpenInterest: toBigNumber(5000000),
    } as EngineSymbol;
    const mappedSymbol = mapEngineSymbolToDisplay(rawSymbol, markets);
    expect(mappedSymbol.priceIncrement.toFixed()).toBe('0.01');
    expect(mappedSymbol.sizeIncrement.eq(addDecimals('0.08'))).toBe(true);
    expect(mappedSymbol.rawPriceIncrement.toFixed()).toBe('0.08');
    expect(mappedSymbol.rawSizeIncrement.eq(addDecimals('0.01'))).toBe(true);
    expect(mappedSymbol.minSize.eq(addDecimals('5'))).toBe(true);
    expect(mappedSymbol.maxOpenInterest?.toFixed()).toBe('5000000');

    const maxWithdrawable = mapEngineMaxWithdrawableToDisplay(
      {
        maxWithdrawable: addDecimals('2'),
        fee: addDecimals('0.01'),
      },
      markets,
      PID,
    );
    expect(maxWithdrawable.maxWithdrawable.eq(addDecimals('16'))).toBe(true);
    expect(maxWithdrawable.fee.eq(addDecimals('0.08'))).toBe(true);

    const feeQuote = mapEngineDynamicFeeQuoteToDisplay(
      {
        requiredFee: addDecimals('0.01'),
        feeCap: addDecimals('0.05'),
        pressure: addDecimals('0.5'),
      },
      markets,
      PID,
    );
    expect(feeQuote.requiredFee.eq(addDecimals('0.08'))).toBe(true);
    expect(feeQuote.feeCap.eq(addDecimals('0.4'))).toBe(true);
    expect(feeQuote.pressure.eq(addDecimals('0.5'))).toBe(true);

    const nlpPool = mapEngineNlpPoolToDisplay(
      {
        poolId: 1,
        subaccountInfo: {
          exists: true,
          balances: [
            {
              type: ProductEngineType.SPOT,
              productId: PID,
              amount: addDecimals('3'),
              oraclePrice: toBigNumber(800),
              totalDeposited: addDecimals('10'),
              totalBorrowed: addDecimals('2'),
            } as SpotBalanceWithProduct,
          ],
          health: {} as GetEngineSubaccountSummaryResponse['health'],
        },
        openOrders: [
          {
            productId: PID,
            price: toBigNumber(800),
            totalAmount: addDecimals('2'),
            unfilledAmount: addDecimals('1'),
          } as EngineOrder,
        ],
      } as unknown as NlpPool,
      markets,
    );
    expect(
      nlpPool.subaccountInfo.balances[0].amount.eq(addDecimals('24')),
    ).toBe(true);
    expect(nlpPool.openOrders[0].price.toFixed()).toBe('100');
    expect(nlpPool.openOrders[0].totalAmount.eq(addDecimals('16'))).toBe(true);
  });

  it('maps IndexerEvent, IndexerCollateralEvent, IndexerV2Ticker, and IndexerV2Symbol', () => {
    const spotMarket = {
      productId: PID,
      type: ProductEngineType.SPOT,
      minSize: addDecimals('1'),
      priceIncrement: toBigNumber('0.08'),
      sizeIncrement: addDecimals('0.01'),
      product: {
        type: ProductEngineType.SPOT,
        productId: PID,
        oraclePrice: toBigNumber(800),
        totalDeposited: addDecimals('10'),
        totalBorrowed: addDecimals('2'),
      },
    } as SpotMarket;

    const spotSnapshot = {
      type: ProductEngineType.SPOT,
      preBalance: { productId: PID, amount: addDecimals('1') },
      postBalance: { productId: PID, amount: addDecimals('3') },
      market: spotMarket,
    } as unknown as IndexerEventSpotStateSnapshot;

    const rawEvent = {
      productId: PID,
      state: spotSnapshot,
      trackedVars: {
        netInterestUnrealized: addDecimals('0.5'),
        netInterestCumulative: addDecimals('1.5'),
        netFundingUnrealized: addDecimals('0'),
        netFundingCumulative: addDecimals('0'),
      },
    } as unknown as IndexerEvent<IndexerEventSpotStateSnapshot>;
    const mappedEvent = mapIndexerEventToDisplay(rawEvent, markets);
    expect(mappedEvent.state.preBalance.amount.eq(addDecimals('8'))).toBe(true);
    expect(mappedEvent.state.postBalance.amount.eq(addDecimals('24'))).toBe(
      true,
    );
    expect(
      mappedEvent.trackedVars.netInterestUnrealized.eq(addDecimals('4')),
    ).toBe(true);
    expect(
      mappedEvent.trackedVars.netInterestCumulative.eq(addDecimals('12')),
    ).toBe(true);

    const mappedCollateral = mapIndexerCollateralEventToDisplay(
      {
        amount: addDecimals('2'),
        newAmount: addDecimals('3'),
        snapshot: spotSnapshot,
      } as unknown as IndexerCollateralEvent,
      markets,
    );
    expect(mappedCollateral.amount.eq(addDecimals('16'))).toBe(true);
    expect(mappedCollateral.newAmount.eq(addDecimals('24'))).toBe(true);
    expect(
      mappedCollateral.snapshot.postBalance.amount.eq(addDecimals('24')),
    ).toBe(true);

    const mappedTicker = mapIndexerV2TickerToDisplay(
      {
        productId: PID,
        tickerId: 'SNDK-PERP_USDT0',
        baseCurrency: 'SNDK',
        quoteCurrency: 'USDT0',
        lastPrice: 800,
        baseVolume: 10,
        quoteVolume: 8000,
        priceChangePercent24h: 2.5,
      },
      markets,
    );
    expect(mappedTicker.lastPrice).toBe(100);
    expect(mappedTicker.baseVolume).toBe(80);
    expect(mappedTicker.quoteVolume).toBe(8000);
    expect(mappedTicker.priceChangePercent24h).toBe(2.5);

    const mappedV2Symbol = mapIndexerV2SymbolToDisplay(
      {
        productId: PID,
        symbol: 'SNDK-PERP',
        priceIncrement: toBigNumber('0.08'),
        sizeIncrement: addDecimals('0.01').toFixed(),
        minSize: addDecimals('5').toFixed(),
        maxOpenInterest: toBigNumber(5000000),
      } as unknown as IndexerV2Symbol,
      markets,
    );
    expect(mappedV2Symbol.priceIncrement.toFixed()).toBe('0.01');
    expect(mappedV2Symbol.sizeIncrement).toBe(addDecimals('0.08').toFixed());
    expect(mappedV2Symbol.rawPriceIncrement.toFixed()).toBe('0.08');
    expect(mappedV2Symbol.rawSizeIncrement).toBe(addDecimals('0.01').toFixed());
    expect(mappedV2Symbol.minSize).toBe(addDecimals('5').toFixed());
    expect(mappedV2Symbol.maxOpenInterest?.toFixed()).toBe('5000000');
  });

  it('serializes scaled x18 strings as valid integers for non-terminating exchange rates', () => {
    const xStockMarkets = marketsWithRate('1.003456075896837599');
    const assertIntString = (val: unknown) => {
      expect(typeof val).toBe('string');
      expect(val).toMatch(/^-?\d+$/);
      expect(() => BigInt(val as string)).not.toThrow();
    };

    const trade = mapEngineServerSubscriptionTradeEventToDisplay(
      {
        type: 'trade',
        product_id: PID,
        timestamp: '1000',
        price: '250010000000000000000',
        taker_qty: '2000000000000000',
        maker_qty: '-2000000000000000',
        is_taker_buyer: true,
      },
      xStockMarkets,
    );
    assertIntString(trade.price);
    assertIntString(trade.taker_qty);
    assertIntString(trade.maker_qty);
    expect(trade.price).toBe('249148922414520116018');
    expect(trade.taker_qty).toBe('2006912151793675');

    const candle = mapEngineServerSubscriptionLatestCandlestickEventToDisplay(
      {
        type: 'latest_candlestick',
        product_id: PID,
        timestamp: '1000',
        granularity: 60,
        open_x18: '250010000000000000000',
        high_x18: '250090000000000000000',
        low_x18: '249990000000000000000',
        close_x18: '250030000000000000000',
        volume: '2000000000000000',
      },
      xStockMarkets,
    );
    assertIntString(candle.open_x18);
    assertIntString(candle.high_x18);
    assertIntString(candle.low_x18);
    assertIntString(candle.close_x18);
    assertIntString(candle.volume);

    const bbo = mapEngineServerSubscriptionBestBidOfferEventToDisplay(
      {
        type: 'best_bid_offer',
        product_id: PID,
        timestamp: '1000',
        bid_price: '250010000000000000000',
        ask_price: '250030000000000000000',
        bid_qty: '2000000000000000',
        ask_qty: '2000000000000000',
      },
      xStockMarkets,
    );
    assertIntString(bbo.bid_price);
    assertIntString(bbo.ask_price);
    assertIntString(bbo.bid_qty);
    assertIntString(bbo.ask_qty);

    const depth = mapEngineServerSubscriptionBookDepthEventToDisplay(
      {
        type: 'book_depth',
        product_id: PID,
        last_max_timestamp: '1',
        min_timestamp: '1',
        max_timestamp: '2',
        bids: [['250010000000000000000', '2000000000000000']],
        asks: [['250030000000000000000', '2000000000000000']],
      },
      xStockMarkets,
    );
    assertIntString(depth.bids[0][0]);
    assertIntString(depth.bids[0][1]);
    assertIntString(depth.asks[0][0]);
    assertIntString(depth.asks[0][1]);

    const allBbo = mapEngineServerSubscriptionAllBboEventToDisplay(
      {
        type: 'all_bbo',
        time: '1000',
        bbos: {
          [String(PID)]: {
            bid: '250010000000000000000',
            ask: '250030000000000000000',
          },
        },
      },
      xStockMarkets,
    );
    assertIntString(allBbo.bbos[String(PID)].bid);
    assertIntString(allBbo.bbos[String(PID)].ask);

    const fill = mapEngineServerSubscriptionFillEventToDisplay(
      {
        type: 'fill',
        product_id: PID,
        timestamp: '1000',
        subaccount: '0x0',
        order_digest: '0x1',
        price: '250010000000000000000',
        filled_qty: '2000000000000000',
        remaining_qty:
          TPSL_MAX_ORDER_SIZE_WITH_DECIMALS.minus('2000000000000000').toFixed(),
        original_qty: TPSL_MAX_ORDER_SIZE_WITH_DECIMALS.toFixed(),
        is_taker: true,
        is_bid: true,
        fee: '1000000000000000',
        submission_idx: '1',
        appendix: '0',
      },
      xStockMarkets,
    );
    assertIntString(fill.price);
    assertIntString(fill.filled_qty);
    assertIntString(fill.original_qty);
    assertIntString(fill.remaining_qty);

    const matchEvent = mapIndexerMatchEventToDisplay(
      {
        productId: PID,
        order: {
          priceX18: '250010000000000000000',
          amount: '2000000000000000',
        },
        baseFilled: toBigNumber('2000000000000000'),
        cumulativeBaseFilled: toBigNumber('2000000000000000'),
        closedAmount: toBigNumber('0'),
        preBalances: { base: { amount: toBigNumber('0') } },
        postBalances: { base: { amount: toBigNumber('2000000000000000') } },
      } as unknown as IndexerMatchEvent,
      xStockMarkets,
    );
    assertIntString(matchEvent.order.priceX18);
    assertIntString(matchEvent.order.amount);

    const v2Symbol = mapIndexerV2SymbolToDisplay(
      {
        productId: PID,
        symbol: 'wQQQx',
        priceIncrement: toBigNumber('0.01'),
        sizeIncrement: '2000000000000000',
        minSize: '5000000000000000000',
        maxOpenInterest: null,
      } as unknown as IndexerV2Symbol,
      xStockMarkets,
    );
    assertIntString(v2Symbol.sizeIncrement);
    expect(v2Symbol.sizeIncrement).toBe('2006912151793675');

    // TWAP amounts are x18 integer strings; price-trigger triggerPrice stays decimal
    const twapOrder = mapTriggerOrderInfoToDisplay(
      {
        order: {
          productId: PID,
          price: toBigNumber('250.01'),
          amount: toBigNumber('2000000000000000'),
          triggerCriteria: {
            type: 'time',
            criteria: { interval: 60, amounts: ['2000000000000000'] },
          },
        },
      } as unknown as TriggerOrderInfo,
      xStockMarkets,
    );
    if (twapOrder.order.triggerCriteria.type === 'time') {
      assertIntString(twapOrder.order.triggerCriteria.criteria.amounts?.[0]);
    }

    const priceTriggerOrder = mapTriggerOrderInfoToDisplay(
      {
        order: {
          productId: PID,
          price: toBigNumber('250.01'),
          amount: toBigNumber('2000000000000000'),
          triggerCriteria: {
            type: 'price',
            criteria: {
              type: 'oracle_price_above',
              triggerPrice: toBigNumber('250.01'),
            },
          },
        },
      } as unknown as TriggerOrderInfo,
      xStockMarkets,
    );
    if (priceTriggerOrder.order.triggerCriteria.type === 'price') {
      const { triggerPrice } = priceTriggerOrder.order.triggerCriteria.criteria;
      expect(typeof triggerPrice).toBe('string');
      expect(triggerPrice).toContain('.');
    }
  });
});
