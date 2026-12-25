import type { AdminProductCardAction } from '../../product-management/components/AdminProductCardActionsMenu';
import type { AdminReviewListItem } from '../types/adminReviews';
import { canOpenAdminReviewProductPreview } from './adminReviewListDisplay';

/** Approve and Disapprove only when they change something, as in the product list. */
export function buildAdminReviewCardActions(review: AdminReviewListItem): AdminProductCardAction[] {
  const actions: AdminProductCardAction[] = [{ id: 'view', label: review.isReply ? 'View Reply' : 'View Review' }];
  if (review.reviewStatus !== 'Approved') {
    actions.push({ id: 'approvalApproved', label: 'Approve' });
  }
  if (review.reviewStatus !== 'Disapproved') {
    actions.push({ id: 'approvalDisapproved', label: 'Disapprove' });
  }
  actions.push({ id: 'preview', label: 'View Product', disabled: !canOpenAdminReviewProductPreview(review) });
  return actions;
}
