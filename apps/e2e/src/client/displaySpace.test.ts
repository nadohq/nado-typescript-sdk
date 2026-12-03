import {
  createDisplaySpaceConversions,
  createNadoClient,
  EMPTY_ASK_PRICE,
  EMPTY_BID_PRICE,
  extractDisplaySpaceExchangeRates,
  mapEngineMarketLiquidityToDisplay,
  mapEngineMarketPriceToDisplay,
  mapIndexerOraclePriceToDisplay,
  mapIndexerV2SymbolToDisplay,
  mapMarketToDisplay,
  NadoClient,
} from '@nadohq/client';
import { ProductEngineType, toBigNumber } from '@nadohq/shared';
import assert from 'node:assert/strict';
import { before, beforeEach, describe, test } from 'node:test';
import { delay } from '../utils/delay';
import { createTestContext } from '../utils/runWithContext';
import { TEST_DELAYS, TEST_TIMEOUTS } from '../utils/testConstants';

void describe(
  '[client]: displaySpace',
  { timeout: TEST_TIMEOUTS.DEFAULT },
  () => {
    let nadoClient: NadoClient;

    before(async () => {
      await delay(TEST_DELAYS.LONG);

      const context = createTestContext();
      nadoClient = createNadoClient(
        { chainEnv: context.env.chainEnv },
        {
          walletClient: context.walletClient,
          publicClient: context.publicClient,
        },
      );
    });

    beforeEach(async () => {
      await delay(TEST_DELAYS.STANDARD);
    });

    void test('maps live scaled market, symbol, price, liquidity, and oracle into display space', async (t) => {
      const [symbols, rawMarkets] = await Promise.all([
        nadoClient.context.indexerClient.getV2Symbols(),
        nadoClient.market.getAllMarkets(),
      ]);

      const displaySpaceExchangeRatesByProductId =
        extractDisplaySpaceExchangeRates(symbols);
      const marketsData = { displaySpaceExchangeRatesByProductId };

      const scaledMarket = rawMarkets.find((market) => {
        const rate = displaySpaceExchangeRatesByProductId[market.productId];
        return rate != null && !rate.eq(1);
      });
      if (!scaledMarket) {
        t.skip('No non-unit scaled product available in this environment');
        return;
      }

      const { productId } = scaledMarket;
      const rate = displaySpaceExchangeRatesByProductId[productId];
      const rawSymbol = Object.values(symbols).find(
        (sym) => sym.productId === productId,
      );
      assert.ok(rawSymbol, `v2 symbol should exist for product ${productId}`);

      // Market mapping: raw increments preserved, oracle scaled, minSize untouched, notional invariant
      const displayMarket = mapMarketToDisplay(scaledMarket, marketsData);
      assert.ok(
        displayMarket.rawPriceIncrement.eq(scaledMarket.priceIncrement),
        'rawPriceIncrement should equal raw market priceIncrement',
      );
      assert.ok(
        displayMarket.rawSizeIncrement.eq(scaledMarket.sizeIncrement),
        'rawSizeIncrement should equal raw market sizeIncrement',
      );
      assert.ok(
        displayMarket.minSize.eq(scaledMarket.minSize),
        'quote-denominated minSize should stay unscaled',
      );
      assert.ok(
        displayMarket.product.oraclePrice
          .times(rate)
          .minus(scaledMarket.product.oraclePrice)
          .abs()
          .lte(scaledMarket.product.oraclePrice.times('1e-12')),
        'display oraclePrice * rate should match raw oraclePrice',
      );

      if (
        scaledMarket.product.type === ProductEngineType.PERP &&
        displayMarket.product.type === ProductEngineType.PERP
      ) {
        const rawNotional = scaledMarket.product.openInterest.times(
          scaledMarket.product.oraclePrice,
        );
        const displayNotional = displayMarket.product.openInterest.times(
          displayMarket.product.oraclePrice,
        );
        assert.ok(
          displayNotional
            .minus(rawNotional)
            .abs()
            .lte(rawNotional.abs().times('1e-12').plus('1e-12')),
          'perp openInterest notional should stay invariant',
        );
      } else if (
        scaledMarket.product.type === ProductEngineType.SPOT &&
        displayMarket.product.type === ProductEngineType.SPOT
      ) {
        const rawNotional = scaledMarket.product.totalDeposited.times(
          scaledMarket.product.oraclePrice,
        );
        const displayNotional = displayMarket.product.totalDeposited.times(
          displayMarket.product.oraclePrice,
        );
        assert.ok(
          displayNotional
            .minus(rawNotional)
            .abs()
            .lte(rawNotional.abs().times('1e-12').plus('1e-12')),
          'spot totalDeposited notional should stay invariant',
        );
      }

      // v2 symbol mapping: sizeIncrement stays a valid integer x18 string
      const displaySymbol = mapIndexerV2SymbolToDisplay(rawSymbol, marketsData);
      assert.ok(
        displaySymbol.rawPriceIncrement.eq(rawSymbol.priceIncrement),
        'v2 symbol rawPriceIncrement should be preserved',
      );
      assert.equal(
        displaySymbol.rawSizeIncrement,
        rawSymbol.sizeIncrement,
        'v2 symbol rawSizeIncrement should be preserved',
      );
      assert.match(
        displaySymbol.sizeIncrement,
        /^\d+$/,
        'scaled v2 symbol sizeIncrement should be an integer x18 string',
      );
      assert.doesNotThrow(() => BigInt(displaySymbol.sizeIncrement));

      // Live market price, liquidity, and oracle queries
      const [rawPrice, rawLiquidity, rawOraclePrices] = await Promise.all([
        nadoClient.market.getLatestMarketPrice({ productId }),
        nadoClient.market.getMarketLiquidity({ productId, depth: 5 }),
        nadoClient.context.indexerClient.getOraclePrices({
          productIds: [productId],
        }),
      ]);

      const conversions = createDisplaySpaceConversions({
        displaySpaceExchangeRatesByProductId,
        allMarkets: { [productId]: displayMarket },
      });

      const displayPrice = mapEngineMarketPriceToDisplay(rawPrice, marketsData);
      if (EMPTY_BID_PRICE.eq(rawPrice.bid)) {
        assert.ok(EMPTY_BID_PRICE.eq(displayPrice.bid));
      } else {
        assert.ok(
          conversions
            .toRawPrice(displayPrice.bid, productId)
            .minus(rawPrice.bid)
            .abs()
            .lte(rawPrice.bid.times('1e-12')),
          'display bid should round-trip to raw bid',
        );
      }
      if (EMPTY_ASK_PRICE.eq(rawPrice.ask)) {
        assert.ok(EMPTY_ASK_PRICE.eq(displayPrice.ask));
      } else {
        assert.ok(
          conversions
            .toRawPrice(displayPrice.ask, productId)
            .minus(rawPrice.ask)
            .abs()
            .lte(rawPrice.ask.times('1e-12')),
          'display ask should round-trip to raw ask',
        );
      }

      const displayLiquidity = mapEngineMarketLiquidityToDisplay(
        rawLiquidity,
        marketsData,
      );
      const rawTicks = [...rawLiquidity.bids, ...rawLiquidity.asks];
      const displayTicks = [...displayLiquidity.bids, ...displayLiquidity.asks];
      assert.equal(displayTicks.length, rawTicks.length);
      for (let i = 0; i < rawTicks.length; i++) {
        assert.ok(
          displayTicks[i].price
            .times(rate)
            .minus(rawTicks[i].price)
            .abs()
            .lte(rawTicks[i].price.times('1e-12')),
          `book tick ${i} display price * rate should match raw price`,
        );
        const rawNotional = rawTicks[i].price.times(rawTicks[i].liquidity);
        const displayNotional = displayTicks[i].price.times(
          displayTicks[i].liquidity,
        );
        assert.ok(
          displayNotional
            .minus(rawNotional)
            .abs()
            .lte(rawNotional.abs().times('1e-12').plus('1e-12')),
          `book tick ${i} notional should stay invariant`,
        );
      }

      const rawOracle = rawOraclePrices.find((p) => p.productId === productId);
      if (rawOracle) {
        const displayOracle = mapIndexerOraclePriceToDisplay(
          rawOracle,
          marketsData,
        );
        assert.ok(
          displayOracle.oraclePrice
            .times(rate)
            .minus(rawOracle.oraclePrice)
            .abs()
            .lte(rawOracle.oraclePrice.abs().times('1e-12').plus('1e-12')),
          'indexer oraclePrice * rate should match raw oraclePrice',
        );
      }

      // Sanity-check display conversion helper for positive price
      assert.equal(
        conversions.isValidPriceForIncrement(
          displayMarket.product.oraclePrice.gt(0)
            ? displayMarket.product.oraclePrice
            : toBigNumber(1),
          productId,
        ),
        true,
      );
    });
  },
);
