import type { AuthUser, StoredUserProfile } from '../../auth/types';
import { resolveAuthSellerId } from '../../auth/utils/resolveAuthSellerId';

export const BUYER_ACCOUNT_DELETE_MESSAGE =
  'This permanently deletes your account and removes your cart and wishlist. Orders and financial records may be retained as required by law. This cannot be undone.';

export const SELLER_ACCOUNT_DELETE_MESSAGE =
  'Your seller profile, listings, and login will be permanently deleted. Orders and financial records may be retained as required by law. This cannot be undone.';

export const BUYER_ACCOUNT_DELETE_SUMMARY =
  'Permanently delete your account and personal shopping data. Financial and order records may be retained as described in our privacy policy.';

export const SELLER_ACCOUNT_DELETE_SUMMARY =
  'Permanently delete your seller profile, listings, and login. Financial and order records may be retained as described in our privacy policy.';

export function isSellerAccountDeletion(
  user: AuthUser | StoredUserProfile | null | undefined,
): boolean {
  if (!user) return false;
  if (user.userRole === 'seller') return true;
  return Boolean(resolveAuthSellerId(user));
}