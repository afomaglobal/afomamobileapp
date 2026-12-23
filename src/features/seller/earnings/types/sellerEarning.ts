import type { OrderUserInfo } from '../../../../services/types/order';

/** Server-side payout status filter — web parity. */
export type SellerEarningsPayoutStatusFilter = '' | 'Pending' | 'InProcess' | 'Paid';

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

/** Commission row returned by GET /commission/seller/{sellerId}. */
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
  createdAt?: string;
  seller?: SellerCommissionSellerRef;
  orderId?: SellerCommissionOrderRef;
}

export interface SellerCommissionsQuery {
  page?: number;
  limit?: number;
  payoutStatus?: SellerEarningsPayoutStatusFilter;
}

export interface SellerCommissionsResponse {
  commissions?: SellerCommissionRecord[];
  totalPages?: number;
}

/** Seller-scoped cart line shown on an earnings card. */
export interface SellerEarningLineItem {
  productName: string;
  sku: string;
  quantity: string;
  /** Already formatted, in the seller's currency. */
  lineTotal: string;
}
