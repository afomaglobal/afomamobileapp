import type {
  CaptureCheckoutOrderRequest,
  CaptureCheckoutOrderResponse,
  CreateCheckoutOrderRequest,
  CreateCheckoutOrderResponse,
  CustomerOrdersListResponse,
  DeliveryProblemReason,
  OrderDetail,
} from '../types/order';
import type { OrderReceipt } from '../types/orderReceipt';
import { apiDelete, apiGet, apiPost } from './request';

export interface GetCustomerOrdersParams {
  page?: number;
  limit?: number;
  search?: string;
  /** Also counts per filter, and each order's `stage`. */
  summary?: 1;
  group?: string;
}

/** GET /orders/getOrders/ByUserId/{userId} */
export async function getOrdersByUserId(
  userId: string,
  params: GetCustomerOrdersParams = {},
): Promise<CustomerOrdersListResponse> {
  return apiGet<CustomerOrdersListResponse>(
    `/orders/getOrders/ByUserId/${encodeURIComponent(userId)}`,
    { params },
    'Failed to load orders',
  );
}

/** POST /paypal/createorder — creates checkout order before payment capture (web parity). */
export async function createCheckoutOrder(
  body: CreateCheckoutOrderRequest,
): Promise<CreateCheckoutOrderResponse> {
  return apiPost<CreateCheckoutOrderResponse>(
    '/paypal/createorder',
    body,
    undefined,
    'Failed to create order',
  );
}

export function extractCreatedOrderId(response: CreateCheckoutOrderResponse): string | undefined {
  return response.Data?.result?.id ?? response.orderId ?? response._id;
}

export function extractPayPalApprovalUrl(
  response: CreateCheckoutOrderResponse,
  orderId: string,
): string {
  const links = response.Data?.result?.links;
  if (Array.isArray(links)) {
    const approveLink = links.find((link) => link?.rel === 'approve' && link.href)?.href;
    if (approveLink) {
      return approveLink;
    }
  }

  return `https://www.paypal.com/checkoutnow?token=${encodeURIComponent(orderId)}`;
}

/** POST /paypal/captureorder — completes checkout payment (web parity). */
export async function captureCheckoutOrder(
  body: CaptureCheckoutOrderRequest,
): Promise<CaptureCheckoutOrderResponse> {
  return apiPost<CaptureCheckoutOrderResponse>(
    '/paypal/captureorder',
    body,
    undefined,
    'Failed to capture PayPal payment',
  );
}

export function extractCaptureOrderDetails(
  response: CaptureCheckoutOrderResponse,
  paymentOrderId: string,
  paymentMethod: 'paypal' | 'stripe' | 'korapay' | 'pay_at_venue' = 'paypal',
): Array<{ label: string; value: string }> {
  const paymentLabel =
    paymentMethod === 'stripe'
      ? 'Payment Intent ID'
      : paymentMethod === 'korapay'
        ? 'Korapay Reference'
        : 'PayPal Order ID';

  const details: Array<{ label: string; value: string }> = [
    { label: paymentLabel, value: paymentOrderId },
  ];

  if (response.orderId) {
    details.push({ label: 'Order Reference', value: response.orderId });
  }

  if (response._id) {
    details.push({ label: 'Internal Order ID', value: response._id });
  }

  if (response.paymentId) {
    details.push({ label: 'Payment ID', value: response.paymentId });
  }

  if (response.status) {
    details.push({ label: 'Payment Status', value: response.status });
  }

  if (response.message) {
    details.push({ label: 'Message', value: response.message });
  }

  return details;
}

/** GET /orders/{orderId} — requires Bearer token (via api client interceptor) */
export async function getOrderById(orderId: string): Promise<OrderDetail> {
  return apiGet<OrderDetail>(`/orders/${encodeURIComponent(orderId)}`, undefined, 'Failed to load order');
}

/** POST /orders/{orderId}/delivery/received — the buyer has these items; an admin settles a problem. */
export async function confirmDelivery(orderId: string, productIds: string[]): Promise<void> {
  await apiPost(
    `/orders/${encodeURIComponent(orderId)}/delivery/received`,
    { productIds },
    undefined,
    "We couldn't save your answer. Please try again.",
  );
}

/** POST /orders/{orderId}/delivery/problem */
export async function reportDeliveryProblem(
  orderId: string,
  body: { productIds: string[]; reason: DeliveryProblemReason; message?: string },
): Promise<void> {
  await apiPost(
    `/orders/${encodeURIComponent(orderId)}/delivery/problem`,
    body,
    undefined,
    "We couldn't save your answer. Please try again.",
  );
}

/** GET /orders/{orderId}/receipt — the buyer's own paid order only. */
export async function getOrderReceipt(orderId: string): Promise<OrderReceipt> {
  return apiGet<OrderReceipt>(
    `/orders/${encodeURIComponent(orderId)}/receipt`,
    undefined,
    'Failed to load receipt',
  );
}

/** DELETE /shipping/cancel-shipment/{orderId} — requires Bearer token */
export async function cancelOrderShipment(orderId: string): Promise<unknown> {
  return apiDelete<unknown>(
    `/shipping/cancel-shipment/${encodeURIComponent(orderId)}`,
    undefined,
    'Failed to cancel order shipment',
  );
}
