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

/** The first of these link coupons not tried on this cart yet. `attempts`: what was tried on it, with this one; keep it for next time. */
export function nextLinkCoupon(cart: CartMap, coupons: string[], tried: string[]): { coupon?: string; attempts: string[] } {
  const all = coupons.map((coupon) => linkCouponAttempt(cart, coupon));
  const attempts = tried.filter((attempt) => all.includes(attempt));
  const next = all.findIndex((attempt) => attempt && !attempts.includes(attempt));
  return next < 0 ? { attempts } : { coupon: coupons[next], attempts: [...attempts, all[next]!] };
}
