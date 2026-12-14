import {
  OtcServerRfqAck,
  OtcServerRfqAuthenticateAck,
  OtcServerRfqMessage,
} from '@nadohq/otc-client';

const MESSAGE_TIMEOUT_MS = 10_000;

interface Waiter {
  matches: (message: OtcServerRfqMessage) => boolean;
  resolve: (message: OtcServerRfqMessage) => void;
  timer: ReturnType<typeof setTimeout>;
}

export interface RfqSocket {
  send(message: object): void;
  /** Resolves with the first unclaimed message the predicate accepts, or rejects after a bounded wait. */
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
  await new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve();
    ws.onerror = () => reject(new Error('RFQ socket failed to open'));
  });

  function next<T extends OtcServerRfqMessage>(
    predicate: (message: OtcServerRfqMessage) => message is T,
  ): Promise<T> {
    const index = inbox.findIndex(predicate);
    if (index >= 0) {
      return Promise.resolve(inbox.splice(index, 1)[0] as T);
    }
    return new Promise<T>((resolve, reject) => {
      const waiter: Waiter = {
        matches: predicate,
        resolve: (message) => resolve(message as T),
        timer: setTimeout(() => {
          waiters.splice(waiters.indexOf(waiter), 1);
          reject(new Error('timed out waiting for RFQ message'));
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
    close: () => {
      for (const waiter of waiters.splice(0)) {
        clearTimeout(waiter.timer);
      }
      ws.close();
    },
  };
}
