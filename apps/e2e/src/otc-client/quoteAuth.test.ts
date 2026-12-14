import {
  buildOtcRfqSubscriptionMessage,
  buildOtcRfqWsUrl,
  OtcServerAuthChallenge,
} from '@nadohq/otc-client';
import { addDecimals, subaccountToHex } from '@nadohq/shared';
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { debugPrint } from '../utils/debugPrint';
import { openRfqSocket, RfqSocket } from '../utils/rfqSocket';
import { createTestContext } from '../utils/runWithContext';
import {
  TEST_OTC_PRICER_ID,
  TEST_PRODUCT_IDS,
  TEST_TIMEOUTS,
} from '../utils/testConstants';
import { RunContext } from '../utils/types';

const SUBACCOUNT_NAME = 'default';

void describe(
  '[otc-client]: RFQ quote authentication',
  { timeout: TEST_TIMEOUTS.DEFAULT },
  () => {
    let ctx: RunContext;

    before(() => {
      ctx = createTestContext();
    });

    // Each test authenticates its own socket: a challenge is valid on one socket only
    async function withAuthenticatedSocket(
      run: (
        socket: RfqSocket,
        challenge: OtcServerAuthChallenge,
      ) => Promise<void>,
    ) {
      const socket = await openRfqSocket(
        buildOtcRfqWsUrl({ url: ctx.endpoints.otcRfqWs, authMode: 'typed' }),
      );
      try {
        const challenge = await socket.next(
          (m): m is OtcServerAuthChallenge =>
            'type' in m && m.type === 'auth_challenge',
        );
        debugPrint('RFQ auth challenge', challenge);
        socket.send(await signChallenge(1, challenge));
        await run(socket, challenge);
      } finally {
        socket.close();
      }
    }

    function signChallenge(id: number, challenge: OtcServerAuthChallenge) {
      return ctx.otc.signQuoteAuth({
        id,
        challenge,
        chainId: ctx.chainId,
        subaccountOwner: ctx.walletClientAddress,
        subaccountName: SUBACCOUNT_NAME,
        signer: 'wallet',
        signerAddress: ctx.walletClientAddress,
      });
    }

    void test('authenticates the owner with the socket challenge', async () => {
      await withAuthenticatedSocket(async (socket, challenge) => {
        const ack = await socket.ack(1);
        debugPrint('RFQ authenticate ack', ack);
        assert.equal(ack.error, undefined);
        const owner = ctx.walletClientAddress.toLowerCase();
        assert.deepEqual(ack.result, {
          owner,
          sender: subaccountToHex({
            subaccountOwner: ctx.walletClientAddress,
            subaccountName: SUBACCOUNT_NAME,
          }),
          signer: owner,
          expires_at_ms: challenge.expiration,
        });
      });
    });

    void test('acks an owner subscribe after authentication', async () => {
      await withAuthenticatedSocket(async (socket) => {
        assert.equal((await socket.ack(1)).error, undefined);
        socket.send(
          buildOtcRfqSubscriptionMessage('subscribe', {
            id: 2,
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

        // The service keeps a subscription to a configured route while its pricer is offline,
        // so an authenticated owner's subscribe always succeeds
        const ack = await socket.ack(2);
        debugPrint('RFQ owner subscribe ack', ack);
        assert.deepEqual(ack, { id: 2, result: null });
      });
    });

    void test('rejects a second authenticate on the same socket', async () => {
      await withAuthenticatedSocket(async (socket, challenge) => {
        assert.equal((await socket.ack(1)).error, undefined);
        socket.send(await signChallenge(2, challenge));

        const ack = await socket.ack(2);
        debugPrint('RFQ repeated authenticate ack', ack);
        assert.equal(ack.result, null);
        assert.equal(ack.error, 'already_authenticated');
      });
    });
  },
);
