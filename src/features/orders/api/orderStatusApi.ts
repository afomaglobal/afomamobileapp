import { apiPut } from '../../../services/api/request';

const FAILED = "We couldn't change the status. Please try again.";

/** PUT /orders/{orderId}/products/{productId}/shipping. notify false: no email for this one. */
export const saveItemStatus = (orderId: string, productId: string, shippingStatus: string, notify: boolean) =>
  apiPut<unknown>(
    `/orders/${encodeURIComponent(orderId)}/products/${encodeURIComponent(productId)}/shipping`,
    { shippingStatus, notify },
    undefined,
    FAILED,
  );

/** PUT /orders/update/status/{orderId} — the whole order: bookings, files, and Delivered. */
export const saveOrderStatus = (orderId: string, status: string) =>
  apiPut<unknown>(`/orders/update/status/${encodeURIComponent(orderId)}`, { status }, undefined, FAILED);
