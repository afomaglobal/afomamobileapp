import type { OrderUserInfo } from '../../../services/types/order';

/** GET /seller-dashboard/seller/{sellerId}/orders/count */
export interface SellerDashboardOrderCounts {
  pendingOrdersCount?: number;
  dispatchedOrdersCount?: number;
  completedOrdersCount?: number;
}

/** GET /seller-dashboard/{sellerId}/pending-payouts */
export interface SellerDashboardPayoutSummary {
  totalPendingPayoutAmount?: number | string | null;
  totalPaidPayoutAmount?: number | string | null;
  /** The same totals in the seller's own currency (null when a rate is missing). */
  currency?: string;
  totalPendingPayoutAmountLocal?: number | null;
  totalPaidPayoutAmountLocal?: number | null;
  totalCommissionsCount?: number;
  pendingCommissionsCount?: number;
  paidCommissionsCount?: number;
}

/** GET /seller-dashboard/seller/{sellerId}/orders/latest — order summary rows */
export interface SellerDashboardOrder {
  _id?: string;
  orderNumber?: string;
  status?: string;
  paymentStatus?: string;
  createdAt?: string;
  userInfo?: OrderUserInfo;
}
