import { describe, expect, it } from '@jest/globals';
import { buildMobileSiweMessage } from './buildMobileSiweMessage';

// Layout of `build_siwe_message` in nado-mobile-be `mobile/tests/login_sessions.rs` (PR #152), which
// matches siwe-rs `Display`: statement block, `Expiration Time` after `Issued At`, then one resource.
const base = {
  domain: 'purps.app',
  uri: 'https://purps.app',
  address: '0xd8da6bf26964af9d7eed9e03e53415d37aa96045',
  chainId: 763373,
  nonce: '0123456789abcdef0123456789abcdef',
  issuedAt: '2026-12-11T12:00:00Z',
  expirationTime: '2026-12-11T12:01:00Z',
} as const;

describe('buildMobileSiweMessage', () => {
  it('builds a wallet message with a checksummed address and a lowercase URN', () => {
    expect(
      buildMobileSiweMessage({
        ...base,
        wallet: '0xD8DA6BF26964AF9D7EED9E03E53415D37AA96045',
      }),
    ).toBe(
      [
        'purps.app wants you to sign in with your Ethereum account:',
        '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        '',
        'Sign in to Nado Mobile.',
        '',
        'URI: https://purps.app',
        'Version: 1',
        'Chain ID: 763373',
        'Nonce: 0123456789abcdef0123456789abcdef',
        'Issued At: 2026-12-11T12:00:00Z',
        'Expiration Time: 2026-12-11T12:01:00Z',
        'Resources:',
        '- urn:nado:wallet:0xd8da6bf26964af9d7eed9e03e53415d37aa96045',
      ].join('\n'),
    );
  });

  it('builds a subaccount message with the given statement and server time strings unchanged', () => {
    expect(
      buildMobileSiweMessage({
        ...base,
        issuedAt: '2026-12-11T12:00:00.123Z',
        expirationTime: '2026-12-11T12:01:00.123Z',
        statement: 'Sign in to Purps.',
        sender:
          '0xD8DA6BF26964AF9D7EED9E03E53415D37AA9604564656661756C740000000000',
      }),
    ).toBe(
      [
        'purps.app wants you to sign in with your Ethereum account:',
        '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        '',
        'Sign in to Purps.',
        '',
        'URI: https://purps.app',
        'Version: 1',
        'Chain ID: 763373',
        'Nonce: 0123456789abcdef0123456789abcdef',
        'Issued At: 2026-12-11T12:00:00.123Z',
        'Expiration Time: 2026-12-11T12:01:00.123Z',
        'Resources:',
        '- urn:nado:subaccount:0xd8da6bf26964af9d7eed9e03e53415d37aa9604564656661756c740000000000',
      ].join('\n'),
    );
  });
});
