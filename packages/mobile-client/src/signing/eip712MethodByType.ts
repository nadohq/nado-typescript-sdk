import { MobileSignedInner } from './types';

/**
 * EIP-712 `method` string for each signed inner payload type.
 */
export const MOBILE_EIP712_METHOD_BY_TYPE: Record<
  MobileSignedInner['type'],
  string
> = {
  tip_detail: 'mobile:query_tip_detail',
  received_tips: 'mobile:query_received_tips',
  mark_tips_seen: 'mobile:execute_mark_tips_seen',
  mark_notifications_seen: 'mobile:execute_mark_notifications_seen',
  tips_history: 'mobile:query_tips_history',
  submit_tip: 'mobile:execute_submit_tip',
  register_expo_token_v2: 'mobile:execute_register_expo_token_v2',
  notification_subscriptions: 'mobile:query_notification_subscriptions',
  update_notification_subscriptions:
    'mobile:execute_update_notification_subscriptions',
  notification_inbox_v2: 'mobile:query_notification_inbox_v2',
  creator_earnings_summary: 'mobile:query_creator_earnings_summary',
  claim_creator_earnings: 'mobile:execute_claim_creator_earnings',
  claim_hyperliquid_profile: 'mobile:execute_claim_hyperliquid_profile',
  record_product_events: 'mobile:execute_record_product_events',
  create_feed_post: 'mobile:execute_create_feed_post',
  create_feed_comment: 'mobile:execute_create_feed_comment',
  create_feed_post_image_uploads:
    'mobile:execute_create_feed_post_image_uploads',
  create_feed_comment_image_uploads:
    'mobile:execute_create_feed_comment_image_uploads',
  create_feed_chart_drawing: 'mobile:execute_create_feed_chart_drawing',
  update_feed_chart_drawing: 'mobile:execute_update_feed_chart_drawing',
  set_feed_like: 'mobile:execute_set_feed_like',
  attribute_orders: 'mobile:execute_attribute_orders',
  set_bio: 'mobile:execute_set_bio',
  create_avatar_upload: 'mobile:execute_create_avatar_upload',
  set_avatar: 'mobile:execute_set_avatar',
  set_username: 'mobile:execute_set_username',
  set_private_mode: 'mobile:execute_set_private_mode',
  register_expo_token: 'mobile:execute_register_expo_token',
  set_follow: 'mobile:execute_set_follow',
  set_follow_batch: 'mobile:execute_set_follow_batch',
};
