import type { AdminCouponListItem } from '../types/adminCoupons';
import {
  formatAdminCouponDiscount,
  formatAdminCouponExpirationDate,
  formatAdminCouponType,
} from './adminCouponsContent';

export function formatAdminCouponUsage(coupon: Pick<AdminCouponListItem, 'usageCount' | 'usageLimitPerCoupon'>): string {
  if (coupon.usageCount == null && coupon.usageLimitPerCoupon == null) {
    return '—';
  }

  const used = coupon.usageCount ?? 0;
  const limit = coupon.usageLimitPerCoupon || 'No limit';
  return `${used} / ${limit}`;
}

export {
  formatAdminCouponDiscount,
  formatAdminCouponExpirationDate,
  formatAdminCouponType,
};
