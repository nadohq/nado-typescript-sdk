import {
  buildOtcRfqWsUrl,
  OtcServerAuthChallenge,
  OtcServerRfqAck,
  OtcServerRfqAuthenticateAck,
  OtcServerRfqMessage,
} from '@nadohq/otc-client';
import { subaccountToHex } from '@nadohq/shared';
import assert from 'node:assert/strict';

import { RunContext } from './types';

const OPEN_TIMEOUT_MS = 10_000;
const MESSAGE_TIMEOUT_MS = 10_000;

/** No matching message arrived within the bounded wait; the socket itself is still open. */
export class RfqMessageTimeoutError extends Error {
  constructor() {
    super('timed out waiting for RFQ message');
  }
}

interface Waiter {
  matches: (message: OtcServerRfqMessage) => boolean;
  resolve: (message: OtcServerRfqMessage) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export interface RfqSocket {
  send(message: object): void;
  /** Resolves with the first unclaimed message the predicate accepts. Rejects after a bounded wait or when the socket closes. */
  next<T extends OtcServerRfqMessage>(
    predicate: (message: OtcServerRfqMessage) => message is T,
  ): Promise<T>;
  /** Resolves with the ack of the request sent with this ID. */
  ack(id: number): Promise<OtcServerRfqAck | OtcServerRfqAuthenticateAck>;
  close(): void;
}

/**
 * Opens an RFQ socket for a test. Messages are buffered from before the socket opens, since a
 * typed socket's challenge is its first frame and is never repeated.
 *
 * @param url The socket URL to open
 * @returns The open socket
 */
export async function openRfqSocket(url: string): Promise<RfqSocket> {
  const ws = new WebSocket(url);
  const inbox: OtcServerRfqMessage[] = [];
  const waiters: Waiter[] = [];
  let closed = false;

  ws.onmessage = (event) => {
    const message = JSON.parse(String(event.data)) as OtcServerRfqMessage;
    const index = waiters.findIndex((waiter) => waiter.matches(message));
    if (index < 0) {
      inbox.push(message);
      return;
    }
    const [waiter] = waiters.splice(index, 1);
    clearTimeout(waiter.timer);
    waiter.resolve(message);
  };
  // Whoever closes it, nothing more arrives: fail the waits instead of leaving them pending
  ws.onclose = () => {
    closed = true;
    for (const waiter of waiters.splice(0)) {
      clearTimeout(waiter.timer);
      waiter.reject(new Error('RFQ socket closed while waiting for a message'));
    }
  };
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.close();
      reject(new Error('timed out opening RFQ socket'));
    }, OPEN_TIMEOUT_MS);
    ws.onopen = () => {
      clearTimeout(timer);
      resolve();
    };
    ws.onerror = () => {
      clearTimeout(timer);
      ws.close();
      reject(new Error('RFQ socket failed to open'));
    };
  });

  function next<T extends OtcServerRfqMessage>(
    predicate: (message: OtcServerRfqMessage) => message is T,
  ): Promise<T> {
    const index = inbox.findIndex(predicate);
    if (index >= 0) {
      return Promise.resolve(inbox.splice(index, 1)[0] as T);
    }
    if (closed) {
      return Promise.reject(new Error('RFQ socket is closed'));
    }
    return new Promise<T>((resolve, reject) => {
      const waiter: Waiter = {
        matches: predicate,
        resolve: (message) => resolve(message as T),
        reject,
        timer: setTimeout(() => {
          waiters.splice(waiters.indexOf(waiter), 1);
          reject(new RfqMessageTimeoutError());
        }, MESSAGE_TIMEOUT_MS),
      };
      waiters.push(waiter);
    });
  }

  return {
    send: (message) => ws.send(JSON.stringify(message)),
    next,
    ack: (id) =>
      next(
        (m): m is OtcServerRfqAck | OtcServerRfqAuthenticateAck =>
          'result' in m && m.id === id,
      ),
    close: () => ws.close(),
  };
}

export const RFQ_TEST_SUBACCOUNT_NAME = 'default';

/**
 * Opens a typed RFQ socket and sends the wallet's `authenticate` for its challenge as request
 * `id`. The caller reads the ack. A challenge is valid on one socket only, so every scenario
 * opens its own.
 *
 * @param ctx Test context whose wallet owns the subaccount and signs
 * @param id Request ID of the `authenticate` message
 * @returns The socket and the challenge it was given
 */
export async function openAuthenticatingRfqSocket(ctx: RunContext, id: number) {
  const socket = await openRfqSocket(
    buildOtcRfqWsUrl({ url: ctx.endpoints.otcRfqWs, authMode: 'typed' }),
  );
  try {
    const challenge = await socket.next(
      (m): m is OtcServerAuthChallenge =>
        'type' in m && m.type === 'auth_challenge',
    );
    socket.send(await signRfqChallenge(ctx, id, challenge));
    return { socket, challenge };
  } catch (error) {
    socket.close();
    throw error;
  }
}

/**
 * Reads the ack of the `authenticate` sent as request `id` and requires it to name the test
 * wallet's identity, held until the challenge expires. A bare `result: null` with the same ID is
 * not an authentication.
 *
 * @param ctx Test context whose wallet authenticated
 * @param socket Socket from {@link openAuthenticatingRfqSocket}
 * @param id Request ID of the `authenticate` message
 * @param challenge The challenge that socket was given
 */
export async function assertRfqSocketAuthenticated(
  ctx: RunContext,
  socket: RfqSocket,
  id: number,
  challenge: OtcServerAuthChallenge,
) {
  const owner = ctx.walletClientAddress.toLowerCase();
  assert.deepEqual(await socket.ack(id), {
    id,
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
}

export function signRfqChallenge(
  ctx: RunContext,
  id: number,
  challenge: OtcServerAuthChallenge,
) {
  return ctx.otc.signQuoteAuth({
    id,
    challenge,
    chainId: ctx.chainId,
    subaccountOwner: ctx.walletClientAddress,
    subaccountName: RFQ_TEST_SUBACCOUNT_NAME,
    signer: 'wallet',
    signerAddress: ctx.walletClientAddress,
  });
}
