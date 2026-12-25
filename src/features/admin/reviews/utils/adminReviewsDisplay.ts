import type { AppBadgeProps } from '../../../../components/ui/AppBadge';
import type { AdminReviewListItem } from '../types/adminReviews';
import { formatAdminReviewStatus } from './adminReviewsContent';

export function getAdminReviewText(review: Pick<AdminReviewListItem, 'reviewText' | 'comment'>): string {
  return review.reviewText?.trim() || review.comment?.trim() || '—';
}

export function getAdminReviewCustomerEmail(review: Pick<AdminReviewListItem, 'UserId'>): string | undefined {
  if (review.UserId && typeof review.UserId === 'object') {
    return review.UserId.email?.trim() || undefined;
  }

  return undefined;
}

export function adminReviewStatusBadgeVariant(
  status?: string | null,
): NonNullable<AppBadgeProps['variant']> {
  const normalized = formatAdminReviewStatus(status);

  if (normalized === 'Approved') {
    return 'success';
  }

  if (normalized === 'Disapproved') {
    return 'danger';
  }

  if (normalized === 'Pending') {
    return 'warning';
  }

  return 'neutral';
}
