import type { CartLineItem } from '../../../../services/types/cart';
import type { OrderBillingAddress, OrderDelivery, OrderDetail, OrderUserInfo, StatusChange } from '../../../../services/types/order';
import type { OrderCounts, OrderGroup } from '../../../orders/utils/orderList';
import type { OrderScope } from '../../../orders/utils/orderScope';
import type { UnbookedShipment } from '../utils/adminShipmentProblem';

export type AdminOrderStatusFilter =
  | ''
  | 'Processing'
  | 'Pending'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export interface AdminOrderListItem extends StatusChange {
  _id?: string;
  orderNumber?: string;
  status?: string;
  /** Where the order is; see ListedOrder. */
  stage?: OrderGroup | null;
  paymentStatus?: string;
  createdAt?: string;
  userInfo?: OrderUserInfo;
  cart?: CartLineItem[];
  deliveries?: OrderDelivery[];
  currency?: string;
  conversionRate?: number | string;
  subTotal?: number | string;
  totalAmount?: number | string;
  totalShippingRate?: number | string;
  serviceFees?: number | string;
  order_price?: number | string;
  billing_address?: OrderBillingAddress;
}

export interface AdminOrderListResponse {
  orders?: AdminOrderListItem[];
  totalOrders?: number;
  totalPages?: number;
  counts?: OrderCounts;
}

export interface AdminOrderListQuery {
  page: number;
  limit: number;
  search?: string;
  group?: OrderGroup;
  /** Days, buyer and shop it was opened for. */
  scope?: OrderScope;
}

export type AdminOrderDetail = OrderDetail &
  AdminOrderListItem & {
    unbookedShipments?: UnbookedShipment[];
  };
