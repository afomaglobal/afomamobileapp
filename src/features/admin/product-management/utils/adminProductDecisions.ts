import type { AdminProductCardAction } from '../components/AdminProductCardActionsMenu';
import type { AdminProductListItem } from '../types/adminProductManagement';

/** Approve and Disapprove for the three dots menu: only the ones that change something. */
export function adminProductDecisions(product: Pick<AdminProductListItem, 'productStatus'>): AdminProductCardAction[] {
  const decisions: AdminProductCardAction[] = [];
  if (product.productStatus !== 'Approved') {
    decisions.push({ id: 'approvalApproved', label: 'Approve' });
  }
  if (product.productStatus !== 'Disapproved') {
    decisions.push({ id: 'approvalDisapproved', label: 'Disapprove' });
  }
  return decisions;
}
