import type { AdminUserListItem } from '../types/adminUserManagement';
import { resolveUserProfileImageUrl } from '../../../../utils/resolveUserProfileImageUrl';
import { getAdminUserInitials } from './adminUserDetailDisplay';
import {
  formatAdminUserDisplayName,
  formatAdminUserRoleLabel,
  getAdminUserFullAccessBadgeLabel,
} from './adminUserRoleOptions';

export interface AdminUserListStatusChip {
  id: string;
  label: string;
  icon: string;
  tone: 'success' | 'info' | 'warning' | 'danger' | 'neutral';
}

function resolveRoleIcon(role?: string): string {
  switch (role) {
    case 'admin':
      return 'shield-outline';
    case 'seller':
      return 'storefront-outline';
    case 'affiliate':
      return 'link-outline';
    default:
      return 'person-outline';
  }
}

function resolveRoleTone(role?: string): AdminUserListStatusChip['tone'] {
  switch (role) {
    case 'admin':
      return 'warning';
    case 'seller':
      return 'success';
    case 'affiliate':
      return 'info';
    default:
      return 'neutral';
  }
}

export function resolveAdminUserListStatusChips(user: AdminUserListItem): AdminUserListStatusChip[] {
  const chips: AdminUserListStatusChip[] = [
    {
      id: 'role',
      label: formatAdminUserRoleLabel(user.userRole),
      icon: resolveRoleIcon(user.userRole),
      tone: resolveRoleTone(user.userRole),
    },
  ];

  if (user.userRole === 'affiliate' && user.affiliateStatus === 'Pending') {
    chips.push({ id: 'approval', label: 'Waiting for approval', icon: 'time-outline', tone: 'warning' });
  } else if (user.userRole === 'affiliate' && user.affiliateStatus === 'Disapproved') {
    chips.push({ id: 'approval', label: 'Not approved', icon: 'close-circle-outline', tone: 'danger' });
  }

  const fullAccessBadge = getAdminUserFullAccessBadgeLabel(user);
  if (fullAccessBadge) {
    chips.push({
      id: 'access',
      label: fullAccessBadge,
      icon: user.fullAccess ? 'key-outline' : 'lock-closed-outline',
      tone: user.fullAccess ? 'warning' : 'neutral',
    });
  }

  return chips;
}

export function resolveAdminUserAvatarUrl(user: AdminUserListItem): string | undefined {
  return resolveUserProfileImageUrl(user.userProfile);
}

export { formatAdminUserDisplayName, getAdminUserInitials };
