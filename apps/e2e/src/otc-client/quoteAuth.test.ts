import {
  buildOtcRfqSubscriptionMessage,
  buildOtcRfqWsUrl,
  OtcServerAuthChallenge,
  OtcServerRfqAck,
  OtcServerRfqAuthenticateAck,
  OtcServerRfqMessage,
} from '@nadohq/otc-client';
import { addDecimals, subaccountToHex } from '@nadohq/shared';
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { assertNonEmptyString } from '../utils/assertions';
import { debugPrint } from '../utils/debugPrint';
import { createTestContext } from '../utils/runWithContext';
import {
  TEST_OTC_PRICER_ID,
  TEST_PRODUCT_IDS,
  TEST_TIMEOUTS,
} from '../utils/testConstants';
import { RunContext } from '../utils/types';

const MESSAGE_TIMEOUT_MS = 10_000;
const SUBACCOUNT_NAME = 'default';

void describe(
  '[otc-client]: RFQ quote authentication',
  { timeout: TEST_TIMEOUTS.DEFAULT },
  () => {
    let ctx: RunContext;
    let ws: WebSocket;
    const inbox: OtcServerRfqMessage[] = [];
    const waiters: Array<(message: OtcServerRfqMessage) => void> = [];

    function nextMessage(): Promise<OtcServerRfqMessage> {
      const queued = inbox.shift();
      if (queued) {
        return Promise.resolve(queued);
      }
      return new Promise((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error('timed out waiting for RFQ message')),
          MESSAGE_TIMEOUT_MS,
        );
        waiters.push((message) => {
          clearTimeout(timer);
          resolve(message);
        });
      });
    }

    async function nextMessageOfKind<T extends OtcServerRfqMessage>(
      predicate: (message: OtcServerRfqMessage) => message is T,
    ): Promise<T> {
      for (;;) {
        const message = await nextMessage();
        if (predicate(message)) {
          return message;
        }
      }
    }

    function nextAck(id: number) {
      return nextMessageOfKind(
        (m): m is OtcServerRfqAck | OtcServerRfqAuthenticateAck =>
          'result' in m && m.id === id,
      );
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

    let challenge: OtcServerAuthChallenge;

    before(async () => {
      ctx = createTestContext();
      ws = new WebSocket(
        buildOtcRfqWsUrl({ url: ctx.endpoints.otcRfqWs, authMode: 'typed' }),
      );
      // Attached before open: the challenge is the first frame and is never repeated
      ws.onmessage = (event) => {
        const message = JSON.parse(String(event.data)) as OtcServerRfqMessage;
        const waiter = waiters.shift();
        if (waiter) {
          waiter(message);
        } else {
          inbox.push(message);
        }
      };
      await new Promise<void>((resolve, reject) => {
        ws.onopen = () => resolve();
        ws.onerror = () => reject(new Error('RFQ socket failed to open'));
      });
    });

    after(() => {
      ws?.close();
    });

    void test('authenticates the owner with the socket challenge', async () => {
      challenge = await nextMessageOfKind(
        (m): m is OtcServerAuthChallenge =>
          'type' in m && m.type === 'auth_challenge',
      );
      debugPrint('RFQ auth challenge', challenge);

      ws.send(JSON.stringify(await signChallenge(1, challenge)));

      const ack = await nextAck(1);
      debugPrint('RFQ authenticate ack', ack);
      assert.equal(ack.error, undefined);
      assert.ok(ack.result);
      const owner = ctx.walletClientAddress.toLowerCase();
      assert.equal(ack.result.owner, owner);
      assert.equal(ack.result.signer, owner);
      assert.equal(
        ack.result.sender,
        subaccountToHex({
          subaccountOwner: ctx.walletClientAddress,
          subaccountName: SUBACCOUNT_NAME,
        }),
      );
      assert.equal(ack.result.expires_at_ms, challenge.expiration);
    });

    void test('acks an owner subscribe after authentication', async () => {
      ws.send(
        JSON.stringify(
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
        ),
      );

      const ack = await nextAck(2);
      debugPrint('RFQ owner subscribe ack', ack);
      assert.equal(ack.result, null);
      // A route with no live pricer still rejects; an authenticated owner is never asked to log in
      assert.notEqual(ack.error, 'auth_required');
      assert.notEqual(ack.error, 'scope_mismatch');
    });

    void test('rejects a second authenticate on the same socket', async () => {
      ws.send(JSON.stringify(await signChallenge(3, challenge)));

      const ack = await nextAck(3);
      debugPrint('RFQ repeated authenticate ack', ack);
      assert.equal(ack.result, null);
      assertNonEmptyString(ack.error, 'ack.error');
      assert.equal(ack.error, 'already_authenticated');
    });
  },
);
