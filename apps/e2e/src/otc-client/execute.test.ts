import { EngineOrderParams } from '@nadohq/engine-client';
import {
  buildOtcRfqSubscriptionMessage,
  OtcQuoteStream,
  OtcServerQuote,
  OtcServerQuoteBatch,
  OtcServerRfqMessage,
  OtcServerTakerOrderParams,
} from '@nadohq/otc-client';
import {
  addDecimals,
  BigNumberish,
  getOrderDigest,
  getOrderNonce,
  getOrderVerifyingAddress,
  packOrderAppendix,
  removeDecimals,
  toBigNumber,
} from '@nadohq/shared';
import assert from 'node:assert/strict';
import { before, beforeEach, describe, test } from 'node:test';
import {
  assertNonEmptyString,
  assertNonNegativeInteger,
} from '../utils/assertions';
import { debugPrint } from '../utils/debugPrint';
import { delay } from '../utils/delay';
import { getExpiration } from '../utils/getExpiration';
import {
  assertRfqSocketAuthenticated,
  openAuthenticatingRfqSocket,
  RfqMessageTimeoutError,
} from '../utils/rfqSocket';
import { createTestContext } from '../utils/runWithContext';
import {
  TEST_DELAYS,
  TEST_OTC_PRICER_ID,
  TEST_PRODUCT_IDS,
  TEST_SUBACCOUNT_NAME,
  TEST_TIMEOUTS,
} from '../utils/testConstants';
import { RunContext } from '../utils/types';

/** Taker sells this much base; negative is a sell on both the RFQ stream and the order. */
const TAKER_SIZE = -0.001;

void describe('[otc-client]: execute', { timeout: TEST_TIMEOUTS.LONG }, () => {
  let ctx: RunContext;

  before(() => {
    ctx = createTestContext();
  });

  beforeEach(async () => {
    await delay(TEST_DELAYS.STANDARD);
  });

  /**
   * Signs a fill-or-kill perp order with the engine builder and strips the engine-only
   * fields, which is exactly what a taker sends to OTC. The digest is computed here, before
   * anything is submitted: a refusal carries none, and a status read needs it.
   */
  async function signTakerOrder(
    price: BigNumberish,
  ): Promise<{ taker: OtcServerTakerOrderParams; takerDigest: string }> {
    const order: EngineOrderParams = {
      subaccountOwner: ctx.walletClientAddress,
      subaccountName: TEST_SUBACCOUNT_NAME,
      price,
      amount: addDecimals(TAKER_SIZE),
      expiration: getExpiration(60),
      appendix: packOrderAppendix({ orderExecutionType: 'fok' }),
    };
    const nonce = getOrderNonce();
    const { payload } = await ctx.engine.payloadBuilder.buildPlaceOrderPayload({
      verifyingAddr: getOrderVerifyingAddress(TEST_PRODUCT_IDS.PERP_BTC),
      chainId: ctx.chainId,
      productId: TEST_PRODUCT_IDS.PERP_BTC,
      order,
      nonce,
    });
    return {
      taker: {
        order: payload.order,
        signature: payload.signature,
        product_id: payload.product_id,
      },
      takerDigest: getOrderDigest({
        order: { ...order, nonce },
        chainId: ctx.chainId,
        productId: TEST_PRODUCT_IDS.PERP_BTC,
      }),
    };
  }

  /**
   * Subscribes the owner's stream on an authenticated socket and resolves with its first
   * `available` quote, or null when the route only quotes it `unavailable` within the wait.
   */
  async function fetchAvailableQuote(): Promise<OtcServerQuote | null> {
    const stream: OtcQuoteStream = {
      type: 'quote',
      productId: TEST_PRODUCT_IDS.PERP_BTC,
      pricerId: TEST_OTC_PRICER_ID,
      wallet: ctx.walletClientAddress,
      size: addDecimals(TAKER_SIZE).toFixed(),
      sizeUnit: 'base',
    };
    const findQuote = (batch: OtcServerQuoteBatch, status?: string) =>
      batch.quotes.find(
        (quote) =>
          quote.product_id === stream.productId &&
          quote.pricer_id === stream.pricerId &&
          quote.wallet.toLowerCase() === stream.wallet.toLowerCase() &&
          quote.size === stream.size &&
          quote.size_unit === stream.sizeUnit &&
          (status === undefined || quote.status === status),
      );
    const isBatch = (m: OtcServerRfqMessage): m is OtcServerQuoteBatch =>
      'type' in m && m.type === 'quote_batch';

    const { socket, challenge } = await openAuthenticatingRfqSocket(ctx, 1);
    try {
      await assertRfqSocketAuthenticated(ctx, socket, 1, challenge);
      socket.send(
        buildOtcRfqSubscriptionMessage('subscribe', {
          id: 2,
          streams: [stream],
        }),
      );
      assert.deepEqual(await socket.ack(2), { id: 2, result: null });

      // The snapshot always names the stream, available or not
      const snapshot = await socket.next(
        (m): m is OtcServerQuoteBatch =>
          isBatch(m) && findQuote(m) !== undefined,
      );
      const quoted = findQuote(snapshot, 'available');
      if (quoted) {
        return quoted;
      }
      const later = await socket
        .next(
          (m): m is OtcServerQuoteBatch =>
            isBatch(m) && findQuote(m, 'available') !== undefined,
        )
        .catch((error: unknown) => {
          if (error instanceof RfqMessageTimeoutError) {
            return null;
          }
          throw error;
        });
      return later ? (findQuote(later, 'available') ?? null) : null;
    } finally {
      socket.close();
    }
  }

  void test('rejects an empty body at admission', async () => {
    const result = await ctx.otc.execute({
      dealId: '',
      taker: {} as OtcServerTakerOrderParams,
    });
    debugPrint('OTC empty execute', result);

    assert.equal(result.status, 'failure');
    assertNonEmptyString(result.error, 'error');
    assertNonNegativeInteger(result.error_code, 'error_code');
    assert.equal(result.failure_stage, 'admission');
    assert.equal(result.retryable, false);
    assert.equal(result.recovery_action, 'sign_new_order');
  });

  void test('fails a signed order priced far from market', async () => {
    const dealId = `e2e-unfillable-${Date.now()}`;
    // Selling far above market cannot fill
    const { taker, takerDigest } = await signTakerOrder(10_000_000);

    const result = await ctx.otc.execute({
      dealId,
      taker,
      pricerId: TEST_OTC_PRICER_ID,
    });
    debugPrint('OTC unfillable execute', result);

    assert.equal(result.status, 'failure');
    assertNonEmptyString(result.error, 'error');
    assertNonNegativeInteger(result.error_code, 'error_code');
    assertNonEmptyString(result.recovery_action, 'recovery_action');
    assertNonEmptyString(result.failure_source, 'failure_source');
    assertNonEmptyString(result.failure_stage, 'failure_stage');

    // A refusal before a record names no deal, and the read below would find none. A record
    // names this deal and the digest computed before submitting
    if (result.taker_digest === undefined) {
      assert.equal(result.deal_id, undefined);
      return;
    }
    assert.equal(result.deal_id, dealId);
    assert.equal(result.taker_digest, takerDigest);

    await delay(TEST_DELAYS.LONG);
    const status = await ctx.otc.getExecutionStatus({ dealId, takerDigest });
    debugPrint('OTC unfillable status', status);

    assert.equal(status.status, 'failure');
    assert.equal(status.deal_id, dealId);
    assert.equal(status.taker_digest, takerDigest);
  });

  void test('fills a signed order at a quoted price', async (context) => {
    const quote = await fetchAvailableQuote();
    if (!quote) {
      context.skip('the route quotes the taker size unavailable');
      return;
    }
    debugPrint('OTC quote', quote);
    const priceX18 = quote.price_x18;
    assert.ok(priceX18, 'available quote should carry price_x18');

    const dealId = `e2e-fill-${Date.now()}`;
    const { taker, takerDigest } = await signTakerOrder(
      removeDecimals(priceX18),
    );
    assert.equal(toBigNumber(taker.order.priceX18).toFixed(), priceX18);

    const result = await ctx.otc.execute({
      dealId,
      taker,
      pricerId: TEST_OTC_PRICER_ID,
    });
    debugPrint('OTC fill execute', result);

    assert.equal(
      result.status,
      'success',
      `expected success, got ${result.status}: ${'error' in result ? result.error : ''}`,
    );
    assert.equal(result.deal_id, dealId);
    assert.equal(result.taker_digest, takerDigest);
    assert.equal('error_code' in result, false);

    await delay(TEST_DELAYS.LONG);
    const status = await ctx.otc.getExecutionStatus({ dealId, takerDigest });
    debugPrint('OTC fill status', status);

    assert.equal(status.status, 'success');
    assert.equal(status.deal_id, dealId);
    assert.equal(status.taker_digest, takerDigest);
  });
});
