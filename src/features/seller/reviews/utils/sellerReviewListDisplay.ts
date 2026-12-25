import type { Ionicons } from '@expo/vector-icons';

import type { AdminProductStatusChipTone } from '../../../admin/product-management/components/AdminProductStatusChip';
import type { SellerReviewListItem } from '../types/sellerReview';
import {
  formatSellerReviewStatus,
  getReviewReplyId,
  sellerReviewStatusBadgeVariant,
} from './sellerReviewsDisplay';

export function resolveSellerReviewListIcon(): keyof typeof Ionicons.glyphMap {
  return 'star-outline';
}

export function resolveSellerReviewListStatusChips(review: SellerReviewListItem) {
  const statusLabel = formatSellerReviewStatus(review.reviewStatus);
  const variant = sellerReviewStatusBadgeVariant(review.reviewStatus);
  const chips: Array<{
    id: string;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    tone: AdminProductStatusChipTone;
  }> = [
    {
      id: 'status',
      label: statusLabel,
      icon:
        variant === 'success'
          ? 'checkmark-circle-outline'
          : variant === 'warning'
            ? 'close-circle-outline'
            : 'time-outline',
      tone:
        variant === 'success' ? 'success' : variant === 'warning' ? 'warning' : 'neutral',
    },
  ];

  if (getReviewReplyId(review)) {
    chips.push({
      id: 'reply',
      label: 'Replied',
      icon: 'chatbubble-ellipses-outline',
      tone: 'info',
    });
  }

  return chips;
}
