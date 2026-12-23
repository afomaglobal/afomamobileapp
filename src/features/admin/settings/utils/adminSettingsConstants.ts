import type { AdminCommissionRateSettingType } from '../types/adminSettings';

export const ADMIN_COMMISSION_RATE_MIN = 0;
/** Highest rate: of the item price, and of a subscription fee. */
export const ADMIN_COMMISSION_RATE_MAX: Record<AdminCommissionRateSettingType, number> = {
  'affiliate-commission': 9,
  'affiliate-seller-commission': 50,
};
/** What the server uses until an admin saves a rate. */
export const ADMIN_COMMISSION_RATE_UNSET: Record<AdminCommissionRateSettingType, number> = {
  'affiliate-commission': 0,
  'affiliate-seller-commission': 20,
};

/** Featured shops: no limit (web parity). `null` = unlimited. */
export const ADMIN_FEATURED_SHOPS_MAX: number | null = null;
