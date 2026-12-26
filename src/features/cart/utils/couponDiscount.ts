import type { CartMap } from '../../../services/types/cart';
import type { AppliedCoupon } from '../../../services/types/coupon';

/** "Discount (SAVE5, 5% off)", as on the website. */
export const couponDiscountLabel = (coupon: AppliedCoupon | null | undefined) => {
  if (!coupon?.couponCode) return 'Discount';
  const percent = coupon.couponType === 'percentage' ? `, ${Number(coupon.discountAmount)}% off` : '';
  return `Discount (${coupon.couponCode}${percent})`;
};

/**
 * What the coupon takes off these items, in CAD, before the server prices the order (utils/orderPricing.js there).
 * A seller's coupon counts for their own items only.
 */
export function couponDiscountCad(cart: CartMap, coupon: AppliedCoupon | null | undefined): number {
  const amount = Number(coupon?.discountAmount) || 0;
  if (amount <= 0) return 0;
  const { userRole, _id } = coupon?.createdBy ?? {};
  const items = Object.values(cart)
    .filter((line) => userRole !== 'seller' || line.productData?.seller?.userId === _id)
    .reduce((sum, line) => sum + (Number(line.totalAmount) || 0), 0);
  return coupon?.couponType === 'percentage' ? (items * Math.min(amount, 100)) / 100 : Math.min(amount, items);
}
