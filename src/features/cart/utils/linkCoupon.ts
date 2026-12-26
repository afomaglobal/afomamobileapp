import type { CartMap } from '../../../services/types/cart';

/**
 * Names one try of a link's coupon on this cart, so the same cart isn't asked about twice.
 * null: nothing to try, because there is no coupon or no item.
 */
export function linkCouponAttempt(cart: CartMap, coupon: string | undefined): string | null {
  const lines = Object.values(cart);
  if (!coupon || !lines.length) return null;
  return `${coupon} ${lines.map((line) => `${line.productData?._id} ${line.orderQuantiy} ${line.totalAmount}`).join()}`;
}
