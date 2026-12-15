import { Subaccount, subaccountToHex } from '@nadohq/shared';
import { MobileLoginSessionMetadata } from '../types/clientTypes';
import { MOBILE_DEAD_LOGIN_SESSION_ERROR_CODES } from '../types/mobileErrorCodes';
import { MobileServerFailureError } from '../types/MobileServerFailureError';

// Isolated subaccounts end their bytes32 with ASCII `iso`.
const ISOLATED_SUBACCOUNT_HEX_SUFFIX = '69736f';

/**
 * Whether a Login Session covers a subaccount, i.e. may send its requests with `Authorization: Bearer`. A
 * `subaccount` scope covers only its bound subaccount; a `wallet` scope covers every non-isolated subaccount
 * of its wallet. For any other subaccount the service answers `AUTH_SUBACCOUNT_FORBIDDEN`, so sign instead.
 */
export function getMobileLoginSessionCoversSubaccount(
  session: Pick<MobileLoginSessionMetadata, 'scope' | 'wallet' | 'subaccount'>,
  subaccount: Subaccount,
): boolean {
  const sender = subaccountToHex(subaccount).toLowerCase();
  if (session.scope === 'subaccount') {
    return sender === session.subaccount?.toLowerCase();
  }
  return (
    subaccount.subaccountOwner.toLowerCase() === session.wallet.toLowerCase() &&
    !sender.endsWith(ISOLATED_SUBACCOUNT_HEX_SUFFIX)
  );
}

/**
 * Whether an error means the Login Session is gone for good: the store is cleared and only a new SIWE sign-in
 * helps, so retrying the request is pointless.
 */
export function isMobileDeadLoginSessionError(
  error: unknown,
): error is MobileServerFailureError {
  return (
    error instanceof MobileServerFailureError &&
    MOBILE_DEAD_LOGIN_SESSION_ERROR_CODES.includes(error.errorCode)
  );
}
