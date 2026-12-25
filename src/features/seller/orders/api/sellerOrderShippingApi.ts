import { apiGet, apiPost, apiRequest } from '../../../../services/api/request';
import type {
  CreatePickupSchedulePayload,
  CreatePickupScheduleResponse,
  GenerateShippingLabelPayload,
  ShipmentDetailsResponse,
} from '../types/sellerOrderShipping';

/** GET /shipping/shipment-details/{shipmentId} */
export async function getShipmentDetails(shipmentId: string): Promise<ShipmentDetailsResponse> {
  return apiGet<ShipmentDetailsResponse>(
    `/shipping/shipment-details/${encodeURIComponent(shipmentId)}`,
    undefined,
    'Failed to load shipment details',
  );
}

/** GET /shipping/fez-label/{orderId}/{trackingNumber} — the PDF's address; Fez makes it some time after booking. */
export async function getFezLabelUrl(orderId: string, trackingNumber: string): Promise<string> {
  const { url } = await apiGet<{ url: string }>(
    `/shipping/fez-label/${encodeURIComponent(orderId)}/${encodeURIComponent(trackingNumber)}`,
    undefined,
    "We couldn't open the label. Please try again.",
  );
  return url;
}

/** POST /shipping/create-schedule */
export async function createPickupSchedule(
  payload: CreatePickupSchedulePayload,
): Promise<CreatePickupScheduleResponse> {
  return apiPost<CreatePickupScheduleResponse>(
    '/shipping/create-schedule',
    payload,
    undefined,
    'Failed to schedule pickup',
  );
}

/** POST /shipping/generate-label — returns HTML label markup for NGShipping. */
export async function generateShippingLabel(
  payload: GenerateShippingLabelPayload,
): Promise<string> {
  return apiRequest<string>(
    {
      method: 'POST',
      url: '/shipping/generate-label',
      data: payload,
      responseType: 'text',
      transformResponse: [(data) => data],
    },
    'Failed to generate shipping label',
  );
}

export type { CreatePickupSchedulePayload, GenerateShippingLabelPayload };
