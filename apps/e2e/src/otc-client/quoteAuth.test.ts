import { buildOtcRfqSubscriptionMessage } from '@nadohq/otc-client';
import { addDecimals, subaccountToHex } from '@nadohq/shared';
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { debugPrint } from '../utils/debugPrint';
import {
  openAuthenticatingRfqSocket,
  RFQ_TEST_SUBACCOUNT_NAME,
  signRfqChallenge,
} from '../utils/rfqSocket';
import { createTestContext } from '../utils/runWithContext';
import {
  TEST_OTC_PRICER_ID,
  TEST_PRODUCT_IDS,
  TEST_TIMEOUTS,
} from '../utils/testConstants';
import { RunContext } from '../utils/types';

void describe(
  '[otc-client]: RFQ quote authentication',
  { timeout: TEST_TIMEOUTS.DEFAULT },
  () => {
    let ctx: RunContext;

    before(() => {
      ctx = createTestContext();
    });

    void test('authenticates the owner with the socket challenge', async () => {
      const { socket, challenge } = await openAuthenticatingRfqSocket(ctx, 1);
      try {
        const ack = await socket.ack(1);
        debugPrint('RFQ authenticate ack', ack);
        const owner = ctx.walletClientAddress.toLowerCase();
        assert.deepEqual(ack, {
          id: 1,
          result: {
            owner,
            sender: subaccountToHex({
              subaccountOwner: ctx.walletClientAddress,
              subaccountName: RFQ_TEST_SUBACCOUNT_NAME,
            }),
            signer: owner,
            expires_at_ms: challenge.expiration,
          },
        });
      } finally {
        socket.close();
      }
    });

    void test('keeps the socket usable after a repeated authenticate', async () => {
      const { socket, challenge } = await openAuthenticatingRfqSocket(ctx, 1);
      try {
        assert.equal((await socket.ack(1)).error, undefined);
        socket.send(await signRfqChallenge(ctx, 2, challenge));

        const repeated = await socket.ack(2);
        debugPrint('RFQ repeated authenticate ack', repeated);
        assert.deepEqual(repeated, {
          id: 2,
          result: null,
          error: 'already_authenticated',
        });

        // The first identity still stands: the service keeps a subscription to a configured
        // route even while its pricer is offline, so this owner subscribe succeeds
        socket.send(
          buildOtcRfqSubscriptionMessage('subscribe', {
            id: 3,
            streams: [
              {
                type: 'quote',
                productId: TEST_PRODUCT_IDS.PERP_BTC,
                pricerId: TEST_OTC_PRICER_ID,
                wallet: ctx.walletClientAddress,
                size: addDecimals(-1).toFixed(),
                sizeUnit: 'base',
              },
            ],
          }),
        );
        assert.deepEqual(await socket.ack(3), { id: 3, result: null });
      } finally {
        socket.close();
      }
    });
  },
);
