import { describe, expect, it } from '@jest/globals';
import {
  getNadoEIP712Domain,
  getNadoEIP712PrimaryType,
  getNadoEIP712Types,
  subaccountToHex,
} from '@nadohq/shared';
import { createWalletClient, http, recoverTypedDataAddress } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { ink } from 'viem/chains';
import { MobileServerSocialFeedExternalImageDimensions } from '../types/serverModelTypes';
import { buildSignedMobileRequest } from './buildSignedMobileRequest';
import { canonicalizeMobileInner } from './canonicalize';
import { MOBILE_EIP712_METHOD_BY_TYPE } from './eip712MethodByType';
import { getMobileNonce } from './nonce';
import { getMobilePayloadHash } from './payloadHash';
import { MobileSignedInner } from './types';

// Fixed test key — these tests are offline (no network I/O) and only exercise local signing/hashing logic.
const FIXED_PRIVATE_KEY =
  '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b786907' as const;
const FIXED_VERIFYING_ADDR = '0x0000000000000000000000000000000000000001';

// Every hash here mirrors the backend's pinned fixtures in mobile/src/api, so a divergence is a
// real wire-format break rather than a stale expectation.
const PINNED_HASHES = {
  create_feed_post:
    '0x5066f6cf7834957d8ecd713cd87d81da4ddaeffe863b86464fbad1f511713c39',
  create_feed_chart_drawing:
    '0x8ad450257f13a75e7632345676ce2da0f55feda3aa1908ea26e8cccb36ce80e2',
  update_feed_chart_drawing:
    '0xe1b04cd83027aaca1e075a59003f70801164f68552abf47a957721d7d5249cf7',
  create_feed_comment:
    '0x2ceb8d696c5f634db823f2e43274bdf565c36819b305315a61964208effc0476',
  create_feed_comment_reply:
    '0x82c728da0f1c11301dba141a346ac065bd840ab61b69e0c3aea2ceafa77137ae',
  set_feed_like_true:
    '0xbf58b6299a44bfe0a7442cb3920e2f1476eb68d00b137a7d63ade73deb4aded0',
  set_feed_like_false:
    '0xed313b08252b37e58f45dff89afe7e2ab2706a5218db15da7e1d77f2eb43aae5',
  set_bio: '0x96206cad01c9b00d69412721842ca0866bb1a82ec90f3979b8bcc91dc96a1243',
  create_avatar_upload:
    '0xb3811340e751e2799d3a24467fa50aeb221e1ecea5aa6599ab09bd2426162495',
  set_avatar_preset:
    '0x9113b26919a71b910a4f61f4342121896a106014acaeef5da5a2d2e3f09e17ab',
  set_avatar_clear:
    '0x8ed3e0bc36cda8de523a22414c495e12385366d1cb61622be807b939505174ae',
  set_avatar_upload:
    '0xe036ffdffa1fdde9104a1cee9bb254352de293550dade21e439a65fc6fbd3d2c',
  set_username:
    '0xb4a55d9eb0be4e5c9457761c0c34c75cf39f7c07bd170700d8dd5e9c7de4a659',
  set_private_mode:
    '0x4d12a06234d751e6ddcc01d8f70836bb5b7e207e573641d1efb5aaf2b0f30d10',
  register_expo_token:
    '0x1b9471afc9bde66f9bffd576d3326420e1bade4e16afa3a73ddc65f27155611c',
  set_follow_true:
    '0x1ff8529b7c1a0111313eed98536e591555a3bcab51133776ce30c6ef32b559b3',
  set_follow_false:
    '0xec9e9e8f32ac4fcf3015f8b7f20c338623ff85db0488703c7fb688519a46e2e5',
  set_follow_batch_true:
    '0x0d86ef133ad5db8968911d102c48599691dcc40094ace985484c3f7e2cb3a87d',
  set_follow_batch_false:
    '0x02272ef5f6c7f9b315a892240af614f9cbbcb1edc69538db37ae1409549ff2fa',
  attribute_orders:
    '0xe39b474500468779b04acc9706f7607961300586d2a8ffb5d0931231c2839126',
  attribute_orders_reversed:
    '0x864c03623779713412a0b88522be4348ded195c771068b9fd33da0df20913376',
  attribute_orders_single:
    '0xe91cc5553ee111a2b0e75eb2ed5cfd361d1f87efdeddfbb75ddebad84f5e93f2',
} as const;

// Every follow fixture on the backend targets this subaccount.
const FIXTURE_TARGET_SUBACCOUNT =
  '0x1111111111111111111111111111111111111111111111111111111111111111' as const;

// Batch follow fixtures target the subaccount above, then this one.
const FIXTURE_SECOND_TARGET_SUBACCOUNT =
  '0x2222222222222222222222222222222222222222222222222222222222222222' as const;

/**
 * Feed vectors from nado-mobile-be at 77ccc52988cdc871ba30d6188fd21015b4b1d49f:
 * mobile/tests/fixtures/feed-{publishing,comment,interaction}-signing.json.
 * Pinned hashes are derived from the backend payload_msgpack_hex, not SDK serialization.
 */
const FEED_SIGNING_FIXTURES = [
  {
    name: 'create_feed_post',
    inner: {
      type: 'create_feed_post',
      client_request_id: '11111111-1111-4111-8111-111111111111',
      position_id: '22222222-2222-4222-8222-222222222222',
      action_id: '33333333-3333-4333-8333-333333333333',
      text: '观点 @Bob',
      mentions: [
        {
          subaccount:
            '0x1111111111111111111111111111111111111111111111111111111111111111',
          start: 3,
          end: 7,
          label: '@Bob',
        },
      ],
      drawing_data_json: '{ "lines": [] }',
    },
    method: 'mobile:execute_create_feed_post',
  },
  {
    name: 'create_feed_chart_drawing',
    inner: {
      type: 'create_feed_chart_drawing',
      item_id: '11111111-1111-4111-8111-111111111111',
      data_json: 'false',
    },
    method: 'mobile:execute_create_feed_chart_drawing',
  },
  {
    name: 'update_feed_chart_drawing',
    inner: {
      type: 'update_feed_chart_drawing',
      item_id: '11111111-1111-4111-8111-111111111111',
      data_json: '0',
    },
    method: 'mobile:execute_update_feed_chart_drawing',
  },
  {
    name: 'create_feed_comment',
    inner: {
      type: 'create_feed_comment',
      client_request_id: '11111111-1111-4111-8111-111111111111',
      root_item_id: '22222222-2222-4222-8222-222222222222',
      text: 'comment',
      mentions: [],
    },
    method: 'mobile:execute_create_feed_comment',
  },
  {
    name: 'create_feed_comment_reply',
    inner: {
      type: 'create_feed_comment',
      client_request_id: '11111111-1111-4111-8111-111111111111',
      root_item_id: '22222222-2222-4222-8222-222222222222',
      reply_to_item_id: '33333333-3333-4333-8333-333333333333',
      text: '评论 @Alice',
      mentions: [
        {
          subaccount:
            '0x1111111111111111111111111111111111111111111111111111111111111111',
          start: 3,
          end: 9,
          label: '@Alice',
        },
      ],
      attached_position_id: '44444444-4444-4444-8444-444444444444',
    },
    method: 'mobile:execute_create_feed_comment',
  },
  {
    name: 'set_feed_like_true',
    inner: {
      type: 'set_feed_like',
      item_id: '11111111-1111-4111-8111-111111111111',
      is_liked: true,
    },
    method: 'mobile:execute_set_feed_like',
  },
  {
    name: 'set_feed_like_false',
    inner: {
      type: 'set_feed_like',
      item_id: '11111111-1111-4111-8111-111111111111',
      is_liked: false,
    },
    method: 'mobile:execute_set_feed_like',
  },
] satisfies {
  name: keyof typeof PINNED_HASHES;
  inner: MobileSignedInner;
  method: string;
}[];

/**
 * Attribution vectors from nado-mobile-be at e9d9a590bc3b711e705482baf646075c28574d8d:
 * mobile/tests/fixtures/creator-attribution-signing.json. The reversed vector checks that the signature covers
 * digest order.
 */
const CREATOR_ATTRIBUTION_SIGNING_FIXTURES = [
  {
    name: 'attribute_orders',
    inner: {
      type: 'attribute_orders',
      item_id: '11111111-1111-4111-8111-111111111111',
      order_digests: [
        '0x1111111111111111111111111111111111111111111111111111111111111111',
        '0x2222222222222222222222222222222222222222222222222222222222222222',
      ],
    },
    method: 'mobile:execute_attribute_orders',
  },
  {
    name: 'attribute_orders_reversed',
    inner: {
      type: 'attribute_orders',
      item_id: '11111111-1111-4111-8111-111111111111',
      order_digests: [
        '0x2222222222222222222222222222222222222222222222222222222222222222',
        '0x1111111111111111111111111111111111111111111111111111111111111111',
      ],
    },
    method: 'mobile:execute_attribute_orders',
  },
  {
    name: 'attribute_orders_single',
    inner: {
      type: 'attribute_orders',
      item_id: '22222222-2222-4222-8222-222222222222',
      order_digests: [
        '0x1111111111111111111111111111111111111111111111111111111111111111',
      ],
    },
    method: 'mobile:execute_attribute_orders',
  },
] satisfies {
  name: keyof typeof PINNED_HASHES;
  inner: MobileSignedInner;
  method: string;
}[];

describe('[mobile-client]: signing (offline)', () => {
  describe('pinned payload hashes', () => {
    it.each([
      ...FEED_SIGNING_FIXTURES,
      ...CREATOR_ATTRIBUTION_SIGNING_FIXTURES,
    ])(
      '$name matches the backend signing vector',
      ({ name, inner, method }) => {
        const reordered = Object.fromEntries(
          Object.entries(inner).reverse(),
        ) as MobileSignedInner;
        expect(getMobilePayloadHash(canonicalizeMobileInner(reordered))).toBe(
          PINNED_HASHES[name],
        );
        expect(MOBILE_EIP712_METHOD_BY_TYPE[inner.type]).toBe(method);
      },
    );

    it('set_bio', () => {
      const inner: MobileSignedInner = {
        type: 'set_bio',
        bio: 'Trading 中文 🚀\nBuilding on @inkhq',
      };
      expect(getMobilePayloadHash(canonicalizeMobileInner(inner))).toBe(
        PINNED_HASHES.set_bio,
      );
    });

    it('create_avatar_upload', () => {
      const inner: MobileSignedInner = {
        type: 'create_avatar_upload',
        content_length: 12345,
      };
      expect(getMobilePayloadHash(canonicalizeMobileInner(inner))).toBe(
        PINNED_HASHES.create_avatar_upload,
      );
    });

    it('set_avatar (preset)', () => {
      const inner: MobileSignedInner = {
        type: 'set_avatar',
        avatar: { type: 'preset', id: 'penguin' },
      };
      expect(getMobilePayloadHash(canonicalizeMobileInner(inner))).toBe(
        PINNED_HASHES.set_avatar_preset,
      );
    });

    it('set_avatar (clear)', () => {
      const inner: MobileSignedInner = { type: 'set_avatar', avatar: null };
      expect(getMobilePayloadHash(canonicalizeMobileInner(inner))).toBe(
        PINNED_HASHES.set_avatar_clear,
      );
    });

    it('set_avatar (upload)', () => {
      const inner: MobileSignedInner = {
        type: 'set_avatar',
        avatar: { type: 'upload', upload_key: 'staging/avatars/test' },
      };
      expect(getMobilePayloadHash(canonicalizeMobileInner(inner))).toBe(
        PINNED_HASHES.set_avatar_upload,
      );
    });

    it('set_username', () => {
      const inner: MobileSignedInner = {
        type: 'set_username',
        display_name: 'Alice.One',
      };
      const hash = getMobilePayloadHash(canonicalizeMobileInner(inner));
      expect(hash).toBe(PINNED_HASHES.set_username);
    });

    it('set_private_mode', () => {
      const inner: MobileSignedInner = {
        type: 'set_private_mode',
        private_mode: true,
      };
      const hash = getMobilePayloadHash(canonicalizeMobileInner(inner));
      expect(hash).toBe(PINNED_HASHES.set_private_mode);
    });

    it('register_expo_token', () => {
      const inner: MobileSignedInner = {
        type: 'register_expo_token',
        expo_token: 'ExponentPushToken[abcdef1234567890abcdef]',
        platform: 'ios',
        locale: 'en-GB',
        app_version: '1.2.3',
      };
      const hash = getMobilePayloadHash(canonicalizeMobileInner(inner));
      expect(hash).toBe(PINNED_HASHES.register_expo_token);
    });

    it('set_follow (follow)', () => {
      const inner: MobileSignedInner = {
        type: 'set_follow',
        subaccount: FIXTURE_TARGET_SUBACCOUNT,
        is_following: true,
      };
      const hash = getMobilePayloadHash(canonicalizeMobileInner(inner));
      expect(hash).toBe(PINNED_HASHES.set_follow_true);
    });

    it('set_follow (unfollow)', () => {
      const inner: MobileSignedInner = {
        type: 'set_follow',
        subaccount: FIXTURE_TARGET_SUBACCOUNT,
        is_following: false,
      };
      const hash = getMobilePayloadHash(canonicalizeMobileInner(inner));
      expect(hash).toBe(PINNED_HASHES.set_follow_false);
    });

    it('set_follow_batch (follow)', () => {
      const inner: MobileSignedInner = {
        type: 'set_follow_batch',
        subaccounts: [
          FIXTURE_TARGET_SUBACCOUNT,
          FIXTURE_SECOND_TARGET_SUBACCOUNT,
        ],
        is_following: true,
      };
      const hash = getMobilePayloadHash(canonicalizeMobileInner(inner));
      expect(hash).toBe(PINNED_HASHES.set_follow_batch_true);
    });

    it('set_follow_batch (unfollow)', () => {
      const inner: MobileSignedInner = {
        type: 'set_follow_batch',
        subaccounts: [
          FIXTURE_TARGET_SUBACCOUNT,
          FIXTURE_SECOND_TARGET_SUBACCOUNT,
        ],
        is_following: false,
      };
      const hash = getMobilePayloadHash(canonicalizeMobileInner(inner));
      expect(hash).toBe(PINNED_HASHES.set_follow_batch_false);
    });
  });

  it('canonicalizes nested avatar fields before hashing', () => {
    const inner: MobileSignedInner = {
      avatar: { id: 'penguin', type: 'preset' },
      type: 'set_avatar',
    };
    expect(getMobilePayloadHash(canonicalizeMobileInner(inner))).toBe(
      PINNED_HASHES.set_avatar_preset,
    );
  });

  it('canonicalizes msgpack key order regardless of input key order', () => {
    // Deliberately construct the inner payload with `type` last — canonicalizeMobileInner must rebuild it
    // with `type` first so the msgpack encoding (and therefore the payload hash) is deterministic.
    const outOfOrderInner = {
      private_mode: true,
      type: 'set_private_mode',
    } as MobileSignedInner;

    const hash = getMobilePayloadHash(canonicalizeMobileInner(outOfOrderInner));
    expect(hash).toBe(PINNED_HASHES.set_private_mode);
  });

  it('canonicalizes multi-field key order regardless of input key order', () => {
    // register_expo_token has the most fields of any signed payload, so it is where a caller is most likely
    // to get the order wrong; canonicalizeMobileInner must rebuild it in the backend's declaration order.
    const outOfOrderInner = {
      app_version: '1.2.3',
      locale: 'en-GB',
      platform: 'ios',
      expo_token: 'ExponentPushToken[abcdef1234567890abcdef]',
      type: 'register_expo_token',
    } as MobileSignedInner;

    const hash = getMobilePayloadHash(canonicalizeMobileInner(outOfOrderInner));
    expect(hash).toBe(PINNED_HASHES.register_expo_token);
  });

  describe('nonce generation', () => {
    it('encodes a ~30s-ahead receive deadline as a bigint', () => {
      const before = Date.now();
      const nonce = getMobileNonce();
      const after = Date.now();

      expect(typeof nonce).toBe('bigint');

      const deadlineMs = nonce / 1_000_000n;
      expect(deadlineMs >= BigInt(before + 29_000)).toBe(true);
      expect(deadlineMs <= BigInt(after + 30_000)).toBe(true);
    });

    it('produces distinct nonces on successive calls', () => {
      const a = getMobileNonce();
      const b = getMobileNonce();
      expect(a).not.toBe(b);
    });
  });

  // Vector from nado-mobile-be PR #110 (feat/creator-rewards-reads): mobile/tests/fixtures/creator-earnings-signing.json,
  // signed by disposable wallet 2 for chain 1 and endpoint 0x0101…0101.
  it('reproduces the backend creator_earnings_summary request byte for byte', async () => {
    const account = privateKeyToAccount(
      '0x0000000000000000000000000000000000000000000000000000000000000002',
    );
    const walletClient = createWalletClient({
      account,
      chain: ink,
      transport: http(),
    });
    const inner: MobileSignedInner = { type: 'creator_earnings_summary' };

    expect(getMobilePayloadHash(canonicalizeMobileInner(inner))).toBe(
      '0xef0bfdd0eacdc0c724559fcca75f27c61b507bb463306704be13fb6eee4abbad',
    );
    expect(MOBILE_EIP712_METHOD_BY_TYPE[inner.type]).toBe(
      'mobile:query_creator_earnings_summary',
    );

    const signedRequest = await buildSignedMobileRequest({
      walletClient,
      subaccountOwner: account.address,
      subaccountName: 'default',
      chainId: 1,
      verifyingAddr: '0x0101010101010101010101010101010101010101',
      inner,
      nonce: 1_795_000_000_000_000_001n,
    });

    expect(signedRequest).toEqual({
      type: 'creator_earnings_summary',
      sender:
        '0x2b5ad5c4795c026514f8317c7a215e218dccd6cf64656661756c740000000000',
      nonce: '1795000000000000001',
      signature:
        '0x8d7f3b2fa0305107d948fa68913d2c625e5b67dea0c40b1617977067c8a90d04655a1b0fb3bfc8603efcd2e425a75635ec8566b5c5a812017c2b0db97d2731f31c',
    });
  });

  // Vector from nado-mobile-be PR #139 (feat/creator-payouts): mobile/tests/fixtures/creator-payout-signing.json,
  // signed by disposable wallet 2 for chain 1 and endpoint 0x0101…0101.
  it('reproduces the backend claim_creator_earnings request byte for byte', async () => {
    const account = privateKeyToAccount(
      '0x0000000000000000000000000000000000000000000000000000000000000002',
    );
    const walletClient = createWalletClient({
      account,
      chain: ink,
      transport: http(),
    });
    const inner: MobileSignedInner = {
      type: 'claim_creator_earnings',
      claim_id: '11111111-1111-4111-8111-111111111111',
    };

    expect(getMobilePayloadHash(canonicalizeMobileInner(inner))).toBe(
      '0xe445adbc9411566da375e560e3f1fd8fee879bd0dc1f2cd56af58a776c62975c',
    );
    expect(MOBILE_EIP712_METHOD_BY_TYPE[inner.type]).toBe(
      'mobile:execute_claim_creator_earnings',
    );

    const signedRequest = await buildSignedMobileRequest({
      walletClient,
      subaccountOwner: account.address,
      subaccountName: 'default',
      chainId: 1,
      verifyingAddr: '0x0101010101010101010101010101010101010101',
      inner,
      nonce: 1_795_000_000_000_000_001n,
    });

    expect(signedRequest).toEqual({
      type: 'claim_creator_earnings',
      claim_id: '11111111-1111-4111-8111-111111111111',
      sender:
        '0x2b5ad5c4795c026514f8317c7a215e218dccd6cf64656661756c740000000000',
      nonce: '1795000000000000001',
      signature:
        '0x37c704b6bff14022012555fc3d9cc222abe39e720856aa692483de7d23285ad8042342edce73efa163ec76e01770dc8c72ccf48ce4c8e291e00212b95b695d901b',
    });
  });

  it('signs a request that recovers to the expected signer with a correctly flattened body', async () => {
    const account = privateKeyToAccount(FIXED_PRIVATE_KEY);
    const walletClient = createWalletClient({
      account,
      chain: ink,
      transport: http(),
    });

    const subaccountOwner = account.address;
    const subaccountName = 'default';
    const chainId = ink.id;
    const verifyingAddr = FIXED_VERIFYING_ADDR;
    const nonce = 30_000_000_000_000n;

    const signedRequest = await buildSignedMobileRequest({
      walletClient,
      subaccountOwner,
      subaccountName,
      chainId,
      verifyingAddr,
      inner: { type: 'set_private_mode', private_mode: true },
      nonce,
    });

    expect(signedRequest.type).toBe('set_private_mode');
    expect(signedRequest.private_mode).toBe(true);
    expect(signedRequest.nonce).toBe(nonce.toString());

    const expectedSender = subaccountToHex({
      subaccountOwner,
      subaccountName,
    }).toLowerCase();
    expect(signedRequest.sender).toBe(expectedSender);

    const payloadHash = getMobilePayloadHash(
      canonicalizeMobileInner({ type: 'set_private_mode', private_mode: true }),
    );
    const recoveredAddress = await recoverTypedDataAddress({
      domain: getNadoEIP712Domain(verifyingAddr, chainId),
      types: getNadoEIP712Types('nado_authentication'),
      primaryType: getNadoEIP712PrimaryType('nado_authentication'),
      message: {
        method: 'mobile:execute_set_private_mode',
        sender: signedRequest.sender,
        payloadHash,
        nonce,
      },
      signature: signedRequest.signature,
    });

    expect(recoveredAddress.toLowerCase()).toBe(account.address.toLowerCase());
  });
});

describe('[mobile-client]: social content signing', () => {
  const requestId = 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA';
  const positionId = 'BBBBBBBB-BBBB-4BBB-8BBB-BBBBBBBBBBBB';
  const itemId = 'CCCCCCCC-CCCC-4CCC-8CCC-CCCCCCCCCCCC';
  const mention = {
    label: '@Alice',
    end: 8,
    start: 2,
    subaccount: FIXTURE_TARGET_SUBACCOUNT,
  };
  const text = '🚀 @Alice  ';
  const drawing = ' { "lines" : [], "enabled": false } ';

  it('canonicalizes every post field and nested mention without changing content', () => {
    const imageIds = ['88888888-8888-4888-8888-888888888888'];
    const input: MobileSignedInner = {
      image_ids: imageIds,
      drawing_data_json: drawing,
      mentions: [mention],
      text,
      action_id: itemId,
      position_id: positionId,
      client_request_id: requestId,
      type: 'create_feed_post',
    };
    const result = canonicalizeMobileInner(input);
    expect(Object.keys(result)).toEqual([
      'type',
      'client_request_id',
      'position_id',
      'action_id',
      'text',
      'mentions',
      'drawing_data_json',
      'image_ids',
    ]);
    if (result.type !== 'create_feed_post') throw new Error('Expected post');
    expect(Object.keys(result.mentions[0])).toEqual([
      'subaccount',
      'start',
      'end',
      'label',
    ]);
    expect(result.client_request_id).toBe(requestId);
    expect(result.action_id).toBe(itemId);
    expect(result.position_id).toBe(positionId);
    expect(result.text).toBe(text);
    expect(result.drawing_data_json).toBe(drawing);
    expect(result.image_ids).toEqual(imageIds);
    expect(result.image_ids).not.toBe(imageIds);
    expect(result.mentions[0]).toEqual({
      subaccount: FIXTURE_TARGET_SUBACCOUNT,
      start: 2,
      end: 8,
      label: '@Alice',
    });
    expect(input.position_id).toBe(positionId);
    expect(Object.keys(mention)).toEqual([
      'label',
      'end',
      'start',
      'subaccount',
    ]);
  });

  it('omits absent optional fields but retains empty text and mention arrays', () => {
    const post = canonicalizeMobileInner({
      type: 'create_feed_post',
      client_request_id: requestId,
      position_id: positionId,
      action_id: undefined,
      text: '',
      mentions: [],
      drawing_data_json: 'false',
    });
    expect(Object.keys(post)).toEqual([
      'type',
      'client_request_id',
      'position_id',
      'text',
      'mentions',
      'drawing_data_json',
    ]);
    const comment = canonicalizeMobileInner({
      type: 'create_feed_comment',
      client_request_id: requestId,
      root_item_id: itemId,
      reply_to_item_id: undefined,
      text,
      mentions: [],
      attached_position_id: undefined,
    });
    expect(Object.keys(comment)).toEqual([
      'type',
      'client_request_id',
      'root_item_id',
      'text',
      'mentions',
    ]);
    expect(getMobilePayloadHash(comment)).not.toBe(
      getMobilePayloadHash({
        ...comment,
        reply_to_item_id: null,
      } as unknown as MobileSignedInner),
    );
  });

  it('canonicalizes comment optionals in backend order and preserves whitespace', () => {
    const comment = canonicalizeMobileInner({
      attached_position_id: positionId,
      mentions: [mention],
      text,
      reply_to_item_id: itemId,
      root_item_id: requestId,
      client_request_id: requestId,
      type: 'create_feed_comment',
    });
    expect(Object.keys(comment)).toEqual([
      'type',
      'client_request_id',
      'root_item_id',
      'reply_to_item_id',
      'text',
      'mentions',
      'attached_position_id',
    ]);
    if (comment.type !== 'create_feed_comment')
      throw new Error('Expected comment');
    expect(comment.attached_position_id).toBe(positionId);
    expect(comment.text).toBe(text);
    expect(Object.keys(comment.mentions[0])).toEqual([
      'subaccount',
      'start',
      'end',
      'label',
    ]);
  });

  it('does not reformat JSON before hashing or normalize falsy drawing values', () => {
    const inner: MobileSignedInner = {
      type: 'update_feed_chart_drawing',
      item_id: itemId,
      data_json: drawing,
    };
    const canonical = canonicalizeMobileInner(inner);
    expect(Object.keys(canonical)).toEqual(['type', 'item_id', 'data_json']);
    expect(getMobilePayloadHash(canonical)).not.toBe(
      getMobilePayloadHash(
        canonicalizeMobileInner({
          ...inner,
          data_json: JSON.stringify(JSON.parse(drawing)),
        }),
      ),
    );
    for (const dataJson of ['false', '0']) {
      expect(
        canonicalizeMobileInner({ ...inner, data_json: dataJson }),
      ).toEqual({
        type: inner.type,
        item_id: itemId,
        data_json: dataJson,
      });
    }
  });

  const payloads: MobileSignedInner[] = [
    {
      type: 'create_feed_post_image_uploads',
      content_hash:
        '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    },
    {
      type: 'create_feed_comment_image_uploads',
      content_hash:
        '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    },
    {
      type: 'create_feed_post',
      client_request_id: requestId,
      position_id: positionId,
      text,
      mentions: [mention],
    },
    {
      type: 'create_feed_comment',
      client_request_id: requestId,
      root_item_id: itemId,
      text,
      mentions: [],
    },
    { type: 'create_feed_chart_drawing', item_id: itemId, data_json: 'false' },
    { type: 'update_feed_chart_drawing', item_id: itemId, data_json: '0' },
    { type: 'set_feed_like', item_id: itemId, is_liked: false },
  ];
  it.each(payloads)(
    'recovers the signer for $type using its execute method domain',
    async (inner) => {
      const account = privateKeyToAccount(FIXED_PRIVATE_KEY);
      const walletClient = createWalletClient({
        account,
        chain: ink,
        transport: http(),
      });
      const nonce = 30_000_000_000_000n;
      const signed = await buildSignedMobileRequest({
        walletClient,
        subaccountOwner: account.address,
        subaccountName: 'default',
        chainId: ink.id,
        verifyingAddr: FIXED_VERIFYING_ADDR,
        nonce,
        inner,
      });
      const canonical = canonicalizeMobileInner(inner);
      const recovered = await recoverTypedDataAddress({
        domain: getNadoEIP712Domain(FIXED_VERIFYING_ADDR, ink.id),
        types: getNadoEIP712Types('nado_authentication'),
        primaryType: getNadoEIP712PrimaryType('nado_authentication'),
        message: {
          method: 'mobile:execute_' + inner.type,
          sender: signed.sender,
          payloadHash: getMobilePayloadHash(canonical),
          nonce,
        },
        signature: signed.signature,
      });
      expect(recovered.toLowerCase()).toBe(account.address.toLowerCase());
      expect(signed).toMatchObject({ ...canonical });
      expect(signed).not.toHaveProperty('payload');
    },
  );
});

describe('[mobile-client]: external image signing', () => {
  it.each(['create_feed_post', 'create_feed_comment'] as const)(
    'canonicalizes optional dimensions after URLs for %s',
    (type) => {
      const base = {
        client_request_id: '11111111-1111-4111-8111-111111111111',
        text: 'image dimensions test',
        mentions: [],
      };
      const inner: MobileSignedInner =
        type === 'create_feed_post'
          ? {
              type,
              ...base,
              position_id: '22222222-2222-4222-8222-222222222222',
            }
          : {
              type,
              ...base,
              root_item_id: '22222222-2222-4222-8222-222222222222',
            };
      const urls = [
        'https://example.com/A.webp?x=%2f',
        'https://example.com/B.gif',
      ];
      const dimensions = [{ height: 231, width: 165 }, null];
      const result = canonicalizeMobileInner({
        external_image_dimensions: dimensions,
        image_urls: urls,
        image_ids: [],
        ...inner,
      });
      expect(Object.keys(result).slice(-3)).toEqual([
        'image_ids',
        'image_urls',
        'external_image_dimensions',
      ]);
      if (result.type !== type) throw new Error('Unexpected signing type');
      expect(result.image_urls).toEqual(urls);
      expect(result.external_image_dimensions).toEqual([
        { width: 165, height: 231 },
        null,
      ]);
      expect(Object.keys(result.external_image_dimensions?.[0] ?? {})).toEqual([
        'width',
        'height',
      ]);
      expect(result.external_image_dimensions).not.toBe(dimensions);
      expect(result.external_image_dimensions?.[0]).not.toBe(dimensions[0]);
      expect(Object.keys(dimensions[0] ?? {})).toEqual(['height', 'width']);
      expect(canonicalizeMobileInner(inner)).not.toHaveProperty(
        'external_image_dimensions',
      );

      const hash = (
        externalImageDimensions?: (MobileServerSocialFeedExternalImageDimensions | null)[],
      ) =>
        getMobilePayloadHash(
          canonicalizeMobileInner({
            ...inner,
            image_urls: urls,
            external_image_dimensions: externalImageDimensions,
          }),
        );
      expect(hash()).not.toBe(hash([]));
      expect(hash(dimensions)).toBe(hash([{ width: 165, height: 231 }, null]));
      expect(hash(dimensions)).not.toBe(hash([...dimensions].reverse()));
      expect(hash(dimensions)).not.toBe(
        hash([{ width: 166, height: 231 }, null]),
      );
      expect(hash(dimensions)).not.toBe(
        hash([{ width: 165, height: 232 }, null]),
      );
      expect(hash(dimensions)).not.toBe(hash([null, null]));
    },
  );

  it.each(['create_feed_post', 'create_feed_comment'] as const)(
    'signs ordered original URL arrays after image_ids for %s',
    (type) => {
      const base = {
        client_request_id: '11111111-1111-4111-8111-111111111111',
        text: 'image test',
        mentions: [],
      };
      const inner: MobileSignedInner =
        type === 'create_feed_post'
          ? {
              type,
              ...base,
              position_id: '22222222-2222-4222-8222-222222222222',
            }
          : {
              type,
              ...base,
              root_item_id: '22222222-2222-4222-8222-222222222222',
            };
      const urls = [
        'https://example.com/A.png?x=%2f',
        'https://example.com/b.png',
      ];
      const result = canonicalizeMobileInner({
        image_urls: urls,
        image_ids: [],
        ...inner,
      });
      expect(Object.keys(result).slice(-2)).toEqual([
        'image_ids',
        'image_urls',
      ]);
      if (result.type !== type) throw new Error('Unexpected signing type');
      expect(result.image_urls).toEqual(urls);
      expect(result.image_urls).not.toBe(urls);
      const hash = (imageUrls?: string[]) =>
        getMobilePayloadHash(
          canonicalizeMobileInner({ ...inner, image_urls: imageUrls }),
        );
      expect(hash()).not.toBe(hash([]));
      expect(hash(urls)).not.toBe(hash([...urls].reverse()));
      expect(hash(urls)).not.toBe(
        hash([urls[0].replace('%2f', '%2F'), urls[1]]),
      );
      expect(hash(urls)).toBe(hash([...urls]));
    },
  );
});
