import type { ListCardTone } from '../../../../components/list/ListCard';
import type { AdminUserCounts, AdminUserListFilter, AdminUserListItem } from '../types/adminUserManagement';
import { formatAdminUserRoleLabel } from './adminUserRoleOptions';

/**
 * The admin's user list. Same filters and words as the website (lib/adminUsers.js);
 * the server counts them (utils/adminUserList.js in the backend).
 */
const FILTERS: Array<{ value: AdminUserListFilter; label: string; alert?: boolean; need?: string }> = [
  { value: 'all', label: 'All' },
  { value: 'waiting', label: 'To Approve', alert: true, need: 'to approve' },
  { value: 'customer', label: 'Customers' },
  { value: 'seller', label: 'Sellers' },
  { value: 'affiliate', label: 'Affiliates' },
  { value: 'admin', label: 'Admins' },
];

export const userFilters = (counts?: Partial<AdminUserCounts>) =>
  FILTERS.map((filter) => ({ ...filter, count: counts?.[filter.value] }));

// Older accounts can have something else than text, e.g. an object as their country.
const clean = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

export const isUserWaiting = (user: AdminUserListItem) =>
  user.userRole === 'affiliate' && user.affiliateStatus === 'Pending';

/** Only for affiliates who aren't approved; everyone else needs no label. */
export function userStatus(user: AdminUserListItem): { label: string; tone: ListCardTone } | null {
  if (isUserWaiting(user)) return { label: 'To Approve', tone: 'warning' };
  return user.userRole === 'affiliate' && user.affiliateStatus === 'Disapproved'
    ? { label: 'Not Approved', tone: 'danger' }
    : null;
}

/** "Customer · Nigeria" or "Admin, full access" */
export function userRoleText(user: AdminUserListItem): string {
  const access = user.userRole === 'admin' ? (user.fullAccess ? ', full access' : ', limited access') : '';
  return [formatAdminUserRoleLabel(user.userRole) + access, clean(user.country)].filter(Boolean).join(' · ');
}

/** Under the name: how to reach them. Empty when the name already is the address. */
export const userEmail = (user: AdminUserListItem) =>
  clean(user.firstName) || clean(user.lastName) ? clean(user.email) : '';

/** Where an affiliate shares links: "Instagram: @ngozi". */
export const userSocial = (user: AdminUserListItem) =>
  [clean(user.social_media), clean(user.social_media_handle)].filter(Boolean).join(': ');
