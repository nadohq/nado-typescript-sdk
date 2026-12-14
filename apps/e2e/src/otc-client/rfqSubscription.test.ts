import {
  buildOtcRfqAdmitMessage,
  buildOtcRfqSubscriptionMessage,
  buildOtcRfqWsUrl,
  OtcQuoteStream,
  OtcServerQuoteBatch,
} from '@nadohq/otc-client';
import { addDecimals } from '@nadohq/shared';
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { assertArray, assertNonEmptyString } from '../utils/assertions';
import { debugPrint } from '../utils/debugPrint';
import {
  assertRfqSocketAuthenticated,
  openAuthenticatingRfqSocket,
  openRfqSocket,
} from '../utils/rfqSocket';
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
    let stream: OtcQuoteStream;

    before(() => {
      ctx = createTestContext();
      stream = {
        type: 'quote',
        productId: TEST_PRODUCT_IDS.PERP_BTC,
        pricerId: TEST_OTC_PRICER_ID,
        wallet: ctx.walletClientAddress,
        size: addDecimals(-1).toFixed(),
        sizeUnit: 'base',
      };
    });

    void test('refuses an owner subscribe on an unauthenticated socket', async () => {
      const socket = await openRfqSocket(ctx.endpoints.otcRfqWs);
      try {
        socket.send(
          buildOtcRfqSubscriptionMessage('subscribe', {
            id: 1,
            streams: [stream],
          }),
        );

        const ack = await socket.ack(1);
        debugPrint('RFQ unauthenticated subscribe ack', ack);
        assert.deepEqual(ack, {
          id: 1,
          result: null,
          error: 'auth_required',
        });
      } finally {
        socket.close();
      }
    });

    void test('subscribes, streams matching quotes and unsubscribes when authenticated', async () => {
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

        const batch = await socket.next(
          (m): m is OtcServerQuoteBatch =>
            'type' in m && m.type === 'quote_batch',
        );
        debugPrint('RFQ quote batch', batch);

        assertNonEmptyString(batch.time, 'batch.time');
        assertArray(batch.quotes, 'batch.quotes');
        assert.ok(batch.quotes.length > 0, 'batch has no quotes');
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

        socket.send(
          buildOtcRfqSubscriptionMessage('unsubscribe', {
            id: 3,
            streams: [stream],
          }),
        );
        assert.deepEqual(await socket.ack(3), { id: 3, result: null });
      } finally {
        socket.close();
      }
    });

    void test('answers admit by whether browser verification is required', async () => {
      const { browser_verification_required: isRequired } =
        await ctx.otc.getRfqStatus();
      const socket = await openRfqSocket(
        buildOtcRfqWsUrl({ url: ctx.endpoints.otcRfqWs, authMode: 'public' }),
      );
      try {
        // Well-formed, expired and signed by no key
        socket.send(
          buildOtcRfqAdmitMessage({ id: 1, ticket: `v1.1.${'0'.repeat(64)}` }),
        );

        const ack = await socket.ack(1);
        debugPrint('RFQ admit ack', ack);
        // An unneeded admit is acknowledged; a needed one must carry a valid ticket
        assert.deepEqual(
          ack,
          isRequired
            ? { id: 1, result: null, error: 'browser_verification_required' }
            : { id: 1, result: null },
        );
      } finally {
        socket.close();
      }
    });

    void test('rejects an unknown method as an invalid request', async () => {
      const socket = await openRfqSocket(ctx.endpoints.otcRfqWs);
      try {
        socket.send({ method: 'ping', id: 1 });

        const ack = await socket.ack(1);
        debugPrint('RFQ bad method ack', ack);
        assert.deepEqual(ack, {
          id: 1,
          result: null,
          error: 'invalid_request',
        });
      } finally {
        socket.close();
      }
    });
  },
);
