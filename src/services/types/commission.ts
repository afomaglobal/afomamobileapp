import type { OrderUserInfo } from './order';

export interface CommissionOrderRef {
  _id?: string;
  orderNumber?: string;
  userInfo?: OrderUserInfo;
  /** The items they earned on. totalAmount in CAD, totalAmountDisplay in the earner's own currency. */
  cart?: Array<{
    orderQuantiy?: number;
    totalAmount?: number;
    totalAmountDisplay?: number | null;
    productData?: { productName?: string; sku?: string };
  }>;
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
  payoutDate?: string;
  /** "coupon", "link" or "shop" (a subscription fee of a shop they brought). */
  earnedFrom?: string[];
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

/** How many each filter has, within the search. */
export interface AffiliateEarningsCounts {
  all: number;
  pending: number;
  inprocess: number;
  paid: number;
  cancelled: number;
}

export interface AffiliateCommissionsResponse {
  /** Over all earnings, whatever page or status is asked for (older servers send none). */
  totals?: { pending: AffiliateEarningsTotal; paid: AffiliateEarningsTotal };
  counts?: AffiliateEarningsCounts;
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
  search?: string;
}
