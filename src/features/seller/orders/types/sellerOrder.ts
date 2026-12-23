import type { CartLineItem } from '../../../../services/types/cart';
import type { OrderBillingAddress, OrderUserInfo } from '../../../../services/types/order';

export type SellerOrderStatusFilter =
  | ''
  | 'Processing'
  | 'Pending'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'OnHold'
  | 'Abandoned'
  | 'Returned'
  | 'ServiceAppointments';

export type SellerLineFulfillmentStatus =
  | 'Processing'
  | 'Dispatch'
  | 'Returned'
  | 'Cancelled';

export interface SellerOrdersListResponse {
  orders?: SellerOrderSummary[];
  totalOrders?: number;
  totalPages?: number;
  currentPage?: number;
}

export interface SellerOrderSummary {
  _id?: string;
  orderNumber?: string;
  status?: string;
  paymentStatus?: string;
  createdAt?: string;
  userInfo?: OrderUserInfo;
  cart?: CartLineItem[];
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
  status?: string;
  search?: string;
  /** Only orders with a booked service. */
  appointments?: 1;
  /** Only orders with a booking of this event (key from `fetchSellerBookingEvents`). */
  event?: string;
}

export interface SellerOrderDetailResponse {
  orders?: SellerOrderDetail;
}
