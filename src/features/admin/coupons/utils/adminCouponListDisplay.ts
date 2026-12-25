import type { Ionicons } from '@expo/vector-icons';

import { couponState, couponStatus } from '../../../coupons/couponList';
import type { AdminProductStatusChipTone } from '../../product-management/components/AdminProductStatusChip';
import type { AdminCouponListItem } from '../types/adminCoupons';

export function resolveAdminCouponListIcon(): keyof typeof Ionicons.glyphMap {
  return 'gift-outline';
}

export function resolveAdminCouponListStatusChips(coupon: AdminCouponListItem) {
  const active = couponState(coupon) === 'active';

  return [
    {
      id: 'status',
      label: couponStatus(coupon).label,
      icon: (active ? 'checkmark-circle-outline' : 'close-circle-outline') as keyof typeof Ionicons.glyphMap,
      tone: (active ? 'success' : 'warning') as AdminProductStatusChipTone,
    },
  ];
}

export function getAdminCouponMenuTitle(coupon: AdminCouponListItem): string {
  return coupon.couponCode?.trim() || 'Coupon';
}
