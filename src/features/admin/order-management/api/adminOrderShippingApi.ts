import { apiPost } from '../../../../services/api/request';

export interface AdminPayShipmentPayload {
  id: string;
  orderId: string;
}

export interface AdminPayShipmentResponse {
  message?: string;
}

/** POST /orders/payShipment */
export async function payAdminOrderShipment(
  payload: AdminPayShipmentPayload,
): Promise<AdminPayShipmentResponse> {
  return apiPost<AdminPayShipmentResponse>(
    '/orders/payShipment',
    payload,
    undefined,
    'Failed to pay shipment',
  );
}

/** POST /orders/{orderId}/book-courier — books the courier again. `checked`: the admin looked at the courier's own site. */
export async function bookAdminOrderCourier(
  orderId: string,
  payload: { sellerId: string; checked: boolean },
): Promise<{ message?: string }> {
  return apiPost<{ message?: string }>(
    `/orders/${encodeURIComponent(orderId)}/book-courier`,
    payload,
    undefined,
    "We couldn't tell if it was booked. Check the order again.",
  );
}
