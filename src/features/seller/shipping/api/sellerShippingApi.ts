import { apiGet, apiPost } from '../../../../services/api/request';
import { ApiError } from '../../../../services/api/errors';
import type {
  DefaultShippingZone,
  SaveSellerShippingConfigRequest,
  SellerShippingConfig,
} from '../types/sellerShipping';
import type { AfomaStandardRates } from '../utils/sellerDeliveryUtils';

/** GET /seller/shipping-config/{sellerId} */
export async function getSellerShippingConfig(sellerId: string): Promise<SellerShippingConfig> {
  return apiGet<SellerShippingConfig>(
    `/seller/shipping-config/${encodeURIComponent(sellerId)}`,
    undefined,
    'Failed to load shipping configuration',
  );
}

/** POST /seller/shipping-config/create */
export async function saveSellerShippingConfig(
  body: SaveSellerShippingConfigRequest,
): Promise<SellerShippingConfig> {
  return apiPost<SellerShippingConfig>(
    '/seller/shipping-config/create',
    body,
    undefined,
    'Failed to save shipping configuration',
  );
}

/**
 * What is wrong with a shop address typed by hand, or null. The server finds its place on the map when it is saved;
 * only one whose city isn't found at all is stopped. When the map can't be reached the address is saved as it is
 * (web: checkTypedAddress in SectionEditors.jsx).
 */
export async function typedAddressProblem(address: Record<string, unknown>): Promise<string | null> {
  if (address.latitude != null) return null;
  const { streetAddress, city, state, country, countryCode } = address;
  try {
    await apiPost('/shipping/locate-pickup', { streetAddress, city, state, country, countryCode }, undefined, '');
  } catch (e) {
    if (e instanceof ApiError && e.statusCode === 422) return e.message || "We couldn't find this city on the map. Check the spelling.";
  }
  return null;
}

/** GET /shipping/pickup-city — a message when couriers may not know the city */
export async function checkPickupCity(city: string, countryCode: string): Promise<string | null> {
  const res = await apiGet<{ message?: string | null }>('/shipping/pickup-city', { params: { city, countryCode } }, 'Failed to check the city');
  return res?.message ?? null;
}

/** GET /seller/shipping-config/zones/default — AFOMA's starter zones for international Seller Delivery. */
export async function getDefaultShippingZones(): Promise<DefaultShippingZone[]> {
  const res = await apiGet<{ zones?: DefaultShippingZone[] }>(
    '/seller/shipping-config/zones/default',
    undefined,
    'Failed to load default zones',
  );
  return Array.isArray(res?.zones) ? res.zones : [];
}

/** GET /settings/public/afoma-standard-delivery — AFOMA prices (naira distance bands), set by admins. */
export async function getAfomaStandardRates(): Promise<AfomaStandardRates | null> {
  const res = await apiGet<{ rates?: AfomaStandardRates }>(
    '/settings/public/afoma-standard-delivery',
    undefined,
    'Failed to load AFOMA Standard rates',
  );
  return Array.isArray(res?.rates?.bands) && res.rates.bands.length ? res.rates : null;
}
