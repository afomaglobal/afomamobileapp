import type { AdminProductCardAction } from '../../product-management/components/AdminProductCardActionsMenu';
import type { AdminUserListItem } from '../types/adminUserManagement';

export function buildAdminUserCardActions(user?: AdminUserListItem | null): AdminProductCardAction[] {
  const affiliateStatus =
    user?.userRole === 'affiliate' ? user.affiliateStatus ?? 'Approved' : undefined;
  const canApprove = affiliateStatus !== undefined && affiliateStatus !== 'Approved';
  const canDisapprove = affiliateStatus !== undefined && affiliateStatus !== 'Disapproved';

  return [
    { id: 'view', label: 'View user' },
    { id: 'edit', label: 'Edit user' },
    ...(canApprove ? [{ id: 'approvalApproved' as const, label: 'Approve Affiliate' }] : []),
    ...(canDisapprove ? [{ id: 'approvalDisapproved' as const, label: 'Disapprove Affiliate' }] : []),
    { id: 'delete', label: 'Delete user', destructive: true },
  ];
}
