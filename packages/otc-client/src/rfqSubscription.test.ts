import { describe, expect, it } from '@jest/globals';
import { OtcQuoteAuthError } from './quoteAuth';
import { OtcRequestError } from './requestError';
import {
  buildOtcRfqAdmitMessage,
  buildOtcRfqSubscriptionMessage,
} from './rfqSubscription';

const stream = {
  type: 'quote' as const,
  productId: 2,
  wallet: '0x2222222222222222222222222222222222222222',
  size: '-1000000000000000000',
  sizeUnit: 'base' as const,
};

describe('buildOtcRfqSubscriptionMessage', () => {
  it('builds one stream as a batch and omits an empty pricer', () => {
    expect(
      buildOtcRfqSubscriptionMessage('subscribe', { id: 1, streams: [stream] }),
    ).toEqual({
      method: 'subscribe',
      id: 1,
      streams: [
        {
          type: 'quote',
          product_id: 2,
          wallet: stream.wallet,
          size: stream.size,
          size_unit: 'base',
        },
      ],
    });
  });

  it('builds several streams and keeps a pricer id', () => {
    expect(
      buildOtcRfqSubscriptionMessage('unsubscribe', {
        id: 2,
        streams: [{ ...stream, pricerId: 'awr' }],
      }),
    ).toEqual({
      method: 'unsubscribe',
      id: 2,
      streams: [
        {
          type: 'quote',
          product_id: 2,
          wallet: stream.wallet,
          size: stream.size,
          size_unit: 'base',
          pricer_id: 'awr',
        },
      ],
    });
  });
});

describe('buildOtcRfqAdmitMessage', () => {
  const ticket = `v1.1800003600000.${'5e'.repeat(32)}`;

  it('carries the ticket under its request id and nothing else', () => {
    expect(JSON.stringify(buildOtcRfqAdmitMessage({ id: 0, ticket }))).toBe(
      `{"method":"admit","id":0,"ticket":"${ticket}"}`,
    );
  });

  // JSON would send NaN as null, which the service cannot answer by ID
  it.each([
    NaN,
    -1,
    1.5,
    Number.MAX_SAFE_INTEGER + 1,
    '1' as unknown as number,
  ])('refuses the request id %p', (id) => {
    const build = () => buildOtcRfqAdmitMessage({ id, ticket });

    expect(build).toThrow(OtcQuoteAuthError);
    expect(build).toThrow(
      expect.objectContaining({ code: 'invalid_request_id' }),
    );
  });

  it.each([
    ['an empty ticket', ''],
    ['a Turnstile token', 'turnstile-token'],
    ['a ticket with a short MAC', ticket.slice(0, -1)],
    ['a missing ticket', undefined as unknown as string],
  ])('refuses %s', (_name, malformed) => {
    const build = () => buildOtcRfqAdmitMessage({ id: 1, ticket: malformed });

    expect(build).toThrow(OtcRequestError);
    expect(build).toThrow(
      expect.objectContaining({ code: 'invalid_admission_ticket' }),
    );
  });
});
