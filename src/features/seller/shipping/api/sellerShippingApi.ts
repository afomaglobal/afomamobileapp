import { apiGet, apiPost } from '../../../../services/api/request';
import { updateSellerProfile } from '../../../../services/api/sellersApi';
import type { SellerProfile } from '../../types/sellerProfile';
import type {
  DefaultShippingZone,
  SaveSellerShippingConfigRequest,
  SellerDeliveryPickup,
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

/** POST /shipping/locate-pickup — the map point of a pickup address typed by hand */
export async function locatePickupAddress(address: {
  streetAddress: string;
  city: string;
  state: string;
  country: string;
  countryCode: string;
}): Promise<Pick<SellerDeliveryPickup, 'latitude' | 'longitude' | 'locationAccuracy'>> {
  return apiPost('/shipping/locate-pickup', address, undefined, "We couldn't check this address. Please try again.");
}

/** The shop's address, from the delivery setup, which warns about the city itself. */
export async function saveShopAddress(sellerId: string, address: Partial<SellerProfile>): Promise<SellerProfile> {
  return updateSellerProfile(sellerId, address as Record<string, unknown>, { cityWarningShown: true });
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
