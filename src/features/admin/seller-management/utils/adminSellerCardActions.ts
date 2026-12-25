import type { AdminProductCardAction } from '../../product-management/components/AdminProductCardActionsMenu';
import type { AdminSellerListItem } from '../types/adminSellerManagement';

export function buildAdminSellerCardActions(seller: AdminSellerListItem): AdminProductCardAction[] {
  const actions: AdminProductCardAction[] = [
    { id: 'view', label: 'View Seller' },
    { id: 'edit', label: 'Edit Basic Info' },
  ];
  if (seller.status !== 'Approved') {
    actions.push({ id: 'approvalApproved', label: 'Approve' });
  }
  if (seller.status !== 'Disapproved') {
    actions.push({ id: 'approvalDisapproved', label: 'Disapprove' });
  }
  return [...actions, { id: 'delete', label: 'Delete Seller', destructive: true }];
}
