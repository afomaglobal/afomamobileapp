import type { OrderUserInfo } from './order';

export interface CommissionOrderRef {
  _id?: string;
  orderNumber?: string;
  userInfo?: OrderUserInfo;
}

/** Row returned by GET /commission/affiliate/{id}: all that was earned on one order, or one subscription fee. */
export interface AffiliateCommissionRecord {
  _id?: string;
  payoutStatus?: string;
  referralAmount?: number | string;
  affiliateAmount?: number | string;
  commissionAmount?: number | string;
  payoutAmount?: number | string;
  /** The referral/affiliate earning in CAD, and in the earner's own currency (null: no rate). */
  earningAmount?: number;
  earningAmountDisplay?: number | null;
  displayCurrency?: string;
  /** What it is for when there is no order: "Subscription: Ada Crafts". */
  description?: string;
  /** A share of a subscription fee waits until this day, in case the fee is refunded. */
  payableFrom?: string;
  createdAt?: string;
  orderId?: CommissionOrderRef;
  userId?: {
    _id?: string;
    firstName?: string;
    lastName?: string;
  };
}

/** `amount` in CAD, `amountDisplay` in the earner's own currency (null: no rate). */
export interface AffiliateEarningsTotal {
  orders: number;
  amount: number;
  amountDisplay: number | null;
}

export interface AffiliateCommissionsResponse {
  /** Over all earnings, whatever page or status is asked for (older servers send none). */
  totals?: { pending: AffiliateEarningsTotal; paid: AffiliateEarningsTotal };
  currency?: string;
  commissions?: AffiliateCommissionRecord[];
  totalCommissionAmount?: number;
  totalCount?: number;
  totalPages?: number;
}

export interface AffiliateCommissionsQuery {
  page?: number;
  limit?: number;
  payoutStatus?: string;
}
