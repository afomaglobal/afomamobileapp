import type { ListCardTone } from '../../components/list/ListCard';
import { formatCouponAmount } from './couponAmount';

/**
 * Coupon lists of admins and sellers. Same filters and words as the website (lib/coupons.js);
 * the server counts them (utils/couponList.js in the backend).
 */
export type CouponState = 'active' | 'expired' | 'used';
export type CouponStateFilter = 'all' | CouponState;
export type CouponOwnerFilter = 'all' | 'afoma' | 'seller' | 'affiliate';
export type CouponCounts = Record<CouponStateFilter, number>;

/** What a list shows of a coupon; admins' and sellers' own types both fit. */
export interface ListedCoupon {
  _id?: string;
  couponCode?: string;
  couponType?: string;
  discountAmount?: number;
  minimumCartAmount?: number;
  currency?: string;
  expirationDate?: string;
  usageLimitPerCoupon?: number | null;
  usageCount?: number;
  createdBy?: string | { _id?: string; firstName?: string; lastName?: string; email?: string; userRole?: string };
}

export interface CouponListQuery {
  page: number;
  limit: number;
  search?: string;
  state?: CouponState;
  owner?: Exclude<CouponOwnerFilter, 'all'>;
  summary: 1;
}

export interface CouponListPage<T> {
  coupons?: T[];
  totalCount?: number;
  totalPages?: number;
  counts?: CouponCounts;
}

const STATES: Array<{ value: CouponStateFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'expired', label: 'Expired' },
  { value: 'used', label: 'Used Up' },
];
export const COUPON_OWNERS: Array<{ value: CouponOwnerFilter; label: string }> = [
  { value: 'all', label: 'Everyone' },
  { value: 'afoma', label: 'AFOMA' },
  { value: 'seller', label: 'Sellers' },
  { value: 'affiliate', label: 'Affiliates' },
];
const STATUS: Record<CouponState, { label: string; tone: ListCardTone }> = {
  active: { label: 'Active', tone: 'success' },
  expired: { label: 'Expired', tone: 'danger' },
  used: { label: 'Used Up', tone: 'neutral' },
};
const ROLES: Record<string, string> = { admin: 'AFOMA', seller: 'Seller', affiliate: 'Affiliate' };

export const couponFilters = (counts?: Partial<CouponCounts>) =>
  STATES.map((filter) => ({ ...filter, count: counts?.[filter.value] }));

const DAY_OVER_EVERYWHERE = 36 * 3600e3;

/** As at checkout (utils/couponExpiry.js in the backend): its last day, saved as midnight UTC, counts until it is over everywhere. */
function couponExpired(coupon: ListedCoupon, now: Date): boolean {
  if (!coupon.expirationDate) return false;
  return new Date(coupon.expirationDate).setUTCHours(0, 0, 0, 0) + DAY_OVER_EVERYWHERE <= now.getTime();
}

/** As at checkout: past its last day, or used as often as allowed. */
export function couponState(coupon: ListedCoupon, now = new Date()): CouponState {
  if (couponExpired(coupon, now)) return 'expired';
  const limit = Number(coupon.usageLimitPerCoupon);
  return limit > 0 && Number(coupon.usageCount || 0) >= limit ? 'used' : 'active';
}

export const couponStatus = (coupon: ListedCoupon) => STATUS[couponState(coupon)];

export const couponDiscountText = (coupon: ListedCoupon) =>
  coupon.couponType === 'percentage'
    ? `${coupon.discountAmount}% off`
    : `${formatCouponAmount(coupon.discountAmount, coupon.currency)} off`;

export const couponMinimumText = (coupon: ListedCoupon) =>
  Number(coupon.minimumCartAmount)
    ? `from ${formatCouponAmount(coupon.minimumCartAmount, coupon.currency)}`
    : 'No minimum';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Jan 31, 2026": the day chosen in the form, in any time zone; '' when there is none. */
export function couponEndText(coupon: ListedCoupon): string {
  const end = coupon.expirationDate ? new Date(coupon.expirationDate) : null;
  return end && !Number.isNaN(end.getTime())
    ? `${MONTHS[end.getUTCMonth()]} ${end.getUTCDate()}, ${end.getUTCFullYear()}`
    : '';
}

/** "Used 3 of 100" */
export const couponUseText = (coupon: ListedCoupon): string =>
  `Used ${coupon.usageCount || 0}${Number(coupon.usageLimitPerCoupon) > 0 ? ` of ${coupon.usageLimitPerCoupon}` : ''}`;

/** On the right of a card, under the discount: ["from NGN 1,000", "Ends Jan 31, 2026"]. */
export function couponTerms(coupon: ListedCoupon): string[] {
  const end = couponEndText(coupon);
  return [couponMinimumText(coupon), end ? `Ends ${end}` : 'No end date'];
}

/** Who made it: "Ada Obi · Seller". */
export function couponOwnerText(coupon: ListedCoupon): string {
  if (!coupon.createdBy || typeof coupon.createdBy === 'string') return '';
  const { firstName, lastName, email, userRole } = coupon.createdBy;
  const name = [firstName, lastName].map((part) => part?.trim()).filter(Boolean).join(' ') || email?.trim();
  return [name, ROLES[userRole ?? '']].filter(Boolean).join(' · ');
}
