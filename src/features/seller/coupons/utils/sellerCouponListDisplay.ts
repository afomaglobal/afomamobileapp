import type { SellerCoupon } from '../types/sellerCoupon';

export function getSellerCouponMenuTitle(coupon: Pick<SellerCoupon, 'couponCode' | 'description'>): string {
  return coupon.couponCode?.trim() || 'Coupon';
}
