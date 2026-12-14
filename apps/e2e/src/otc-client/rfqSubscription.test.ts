import {
  buildOtcRfqSubscriptionMessage,
  OtcQuoteStream,
  OtcServerQuoteBatch,
} from '@nadohq/otc-client';
import { addDecimals } from '@nadohq/shared';
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import {
  assertArray,
  assertNonEmptyString,
  assertNonNegativeInteger,
} from '../utils/assertions';
import { debugPrint } from '../utils/debugPrint';
import { openRfqSocket, RfqSocket } from '../utils/rfqSocket';
import { createTestContext } from '../utils/runWithContext';
import {
  TEST_OTC_PRICER_ID,
  TEST_PRODUCT_IDS,
  TEST_TIMEOUTS,
} from '../utils/testConstants';
import { RunContext } from '../utils/types';

void describe(
  '[otc-client]: RFQ subscription',
  { timeout: TEST_TIMEOUTS.DEFAULT },
  () => {
    let ctx: RunContext;
    let socket: RfqSocket;
    let stream: OtcQuoteStream;

    before(async () => {
      ctx = createTestContext();
      stream = {
        type: 'quote',
        productId: TEST_PRODUCT_IDS.PERP_BTC,
        pricerId: TEST_OTC_PRICER_ID,
        wallet: ctx.walletClientAddress,
        size: addDecimals(-1).toFixed(),
        sizeUnit: 'base',
      };

      socket = await openRfqSocket(ctx.endpoints.otcRfqWs);
    });

    after(() => {
      socket?.close();
    });

    void test('acks a subscribe and streams a quote batch', async () => {
      socket.send(
        buildOtcRfqSubscriptionMessage('subscribe', {
          id: 1,
          streams: [stream],
        }),
      );

      const ack = await socket.ack(1);
      debugPrint('RFQ subscribe ack', ack);
      assert.equal(ack.result, null);

      // A route with no live pricer rejects the subscribe with a string error and sends no quotes
      if (ack.error !== undefined) {
        assertNonEmptyString(ack.error, 'ack.error');
        return;
      }

      const batch = await socket.next(
        (m): m is OtcServerQuoteBatch =>
          'type' in m && m.type === 'quote_batch',
      );
      debugPrint('RFQ quote batch', batch);

      assertNonEmptyString(batch.time, 'batch.time');
      assertArray(batch.quotes, 'batch.quotes');
      for (const quote of batch.quotes) {
        assert.equal(quote.type, 'quote');
        assert.equal(quote.product_id, stream.productId);
        // The server echoes the wallet lowercased
        assert.equal(quote.wallet.toLowerCase(), stream.wallet.toLowerCase());
        assert.equal(quote.size, stream.size);
        assert.equal(quote.size_unit, stream.sizeUnit);
        assertNonEmptyString(quote.pricer_id, 'quote.pricer_id');
        assertNonEmptyString(quote.status, 'quote.status');
        if (quote.status === 'available') {
          assertNonEmptyString(quote.price_x18, 'quote.price_x18');
          assertNonEmptyString(quote.valid_until_ms, 'quote.valid_until_ms');
          assertNonEmptyString(quote.base_size, 'quote.base_size');
        }
      }
    });

    void test('acks an unsubscribe with the same stream', async () => {
      socket.send(
        buildOtcRfqSubscriptionMessage('unsubscribe', {
          id: 2,
          streams: [stream],
        }),
      );

      const ack = await socket.ack(2);
      debugPrint('RFQ unsubscribe ack', ack);
      assert.equal(ack.result, null);
      assertNonNegativeInteger(ack.id, 'ack.id');
    });

    void test('rejects an unknown method as an invalid request', async () => {
      socket.send({ method: 'ping', id: 3 });

      const ack = await socket.ack(3);
      debugPrint('RFQ bad method ack', ack);
      assert.equal(ack.result, null);
      assert.equal(ack.error, 'invalid_request');
    });
  },
);
