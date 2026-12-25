import type { CartLineItem } from '../../../../services/types/cart';
import type { OrderBillingAddress, OrderDelivery, OrderUserInfo } from '../../../../services/types/order';
import type { OrderCounts, OrderFilter, OrderGroup } from '../../../orders/utils/orderList';

export type SellerOrderFilter = OrderFilter | 'appointments';

export interface SellerOrdersListResponse {
  orders?: SellerOrderSummary[];
  totalOrders?: number;
  totalPages?: number;
  currentPage?: number;
  counts?: OrderCounts;
}

export interface SellerOrderSummary {
  _id?: string;
  orderNumber?: string;
  status?: string;
  /** Where this shop's part of the order is; see ListedOrder. */
  stage?: OrderGroup | null;
  paymentStatus?: string;
  createdAt?: string;
  userInfo?: OrderUserInfo;
  cart?: CartLineItem[];
  deliveries?: OrderDelivery[];
  currency?: string;
  conversionRate?: number | string;
}

export interface SellerOrderDetail extends SellerOrderSummary {
  filteredCart?: CartLineItem[];
  billing_address?: OrderBillingAddress;
}

export interface GetSellerOrdersParams {
  page?: number;
  limit?: number;
  group?: OrderGroup;
  /** Also the counts per filter and each order's stage. */
  summary?: 1;
  search?: string;
  /** Exact times: `from` included, `to` not. */
  from?: string;
  to?: string;
  /** One of a buyer's orders, for all of theirs. */
  buyer?: string;
  /** Only orders with a booked service. */
  appointments?: 1;
  /** Only orders with a booking of this event (key from `fetchSellerBookingEvents`). */
  event?: string;
}

export interface SellerOrderDetailResponse {
  orders?: SellerOrderDetail;
}
