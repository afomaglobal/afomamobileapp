import { apiDelete, apiGet } from '../../../../services/api/request';
import { orderScopeParams } from '../../../orders/utils/orderScope';
import type {
  AdminOrderDetail,
  AdminOrderListItem,
  AdminOrderListQuery,
  AdminOrderListResponse,
} from '../types/adminOrderManagement';

function buildAdminOrderListParams(query: AdminOrderListQuery): Record<string, string | number> {
  const params: Record<string, string | number> = {
    page: query.page,
    limit: query.limit,
    summary: 1,
  };

  if (query.search) {
    params.search = query.search;
  }

  if (query.group) {
    params.group = query.group;
  }

  return { ...params, ...orderScopeParams(query.scope ?? {}) };
}

/** GET /orders — platform-wide admin order list (web parity). */
export async function getAdminOrderList(query: AdminOrderListQuery): Promise<AdminOrderListResponse> {
  const response = await apiGet<AdminOrderListResponse | AdminOrderListItem[]>(
    '/orders',
    { params: buildAdminOrderListParams(query) },
    'Failed to load orders',
  );

  if (Array.isArray(response)) {
    return {
      orders: response,
      totalOrders: response.length,
      totalPages: 1,
    };
  }

  const orders = Array.isArray(response.orders) ? response.orders : [];

  return {
    orders,
    totalOrders: response.totalOrders ?? orders.length,
    totalPages: response.totalPages ?? 1,
    counts: response.counts,
  };
}

/** GET /orders/{orderId} — admin order detail. */
export async function getAdminOrderById(orderId: string): Promise<AdminOrderDetail> {
  return apiGet<AdminOrderDetail>(
    `/orders/${encodeURIComponent(orderId)}`,
    undefined,
    'Failed to load order',
  );
}

/** DELETE /orders/{orderId} - for good, with its commissions and bookings. The server says why it can't. */
export async function deleteAdminOrder(orderId: string): Promise<void> {
  await apiDelete<void>(`/orders/${encodeURIComponent(orderId)}`, undefined, 'Failed to delete order');
}

/** DELETE /shipping/cancel-shipment/{orderId} */
export async function cancelAdminOrderShipment(orderId: string): Promise<void> {
  await apiDelete<void>(
    `/shipping/cancel-shipment/${encodeURIComponent(orderId)}`,
    undefined,
    'Failed to cancel shipment',
  );
}
