import type { OrderUserInfo } from '../../../../services/types/order';

export type SellerEarningsFilter = 'all' | 'pending' | 'inprocess' | 'paid' | 'cancelled';
export type SellerEarningsCounts = Partial<Record<SellerEarningsFilter, number>>;

export interface SellerCommissionSellerRef {
  _id?: string;
}

export interface SellerCommissionOrderRef {
  _id?: string;
  orderNumber?: string;
  userInfo?: OrderUserInfo;
  cart?: unknown;
  currency?: string;
  conversionRate?: number | string;
}

/** One payout of GET /commission/seller/{sellerId}?view=payouts: all the seller's items in one order, a reward or a referral. */
export interface SellerCommissionRecord {
  _id?: string;
  payoutStatus?: string;
  payoutAmount?: number | string;
  referralAmount?: number | string;
  /** Exact payout in the seller's currency, fixed at the sale. */
  payoutAmountLocal?: number | null;
  payoutCurrency?: string;
  /** Amounts in the seller's own currency, worked out by the server (null when unknown). */
  displayCurrency?: string;
  payoutAmountDisplay?: number | null;
  referralAmountDisplay?: number | null;
  /** What the affiliate whose link or coupon made this sale got from the seller, in CAD and in displayCurrency. */
  affiliateFee?: number;
  affiliateFeeDisplay?: number | null;
  /** Part of it was sent already: what is still to come, in CAD and in displayCurrency. */
  leftAmount?: number;
  leftAmountDisplay?: number | null;
  /** The customer paid the seller at the appointment, so AFOMA sends nothing. */
  payAtVenue?: boolean;
  rewardMilestone?: string;
  rewardDescription?: string;
  payoutDate?: string;
  createdAt?: string;
  /** Missing on what they earned on an order of a shop they referred. */
  seller?: SellerCommissionSellerRef;
  orderId?: SellerCommissionOrderRef;
}

export interface SellerCommissionsQuery {
  page?: number;
  limit?: number;
  search?: string;
  filter?: Exclude<SellerEarningsFilter, 'all'>;
}

export interface SellerCommissionsResponse {
  commissions?: SellerCommissionRecord[];
  totalCount?: number;
  totalPages?: number;
  counts?: SellerEarningsCounts;
}

/** Seller-scoped cart line shown on an earnings card. */
export interface SellerEarningLineItem {
  productName: string;
  sku: string;
  quantity: string;
  /** Already formatted, in the seller's currency. */
  lineTotal: string;
}
