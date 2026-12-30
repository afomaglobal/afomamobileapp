import type { GeoFields } from '../../utils/geoFields';
import type { CartMap } from './cart';

/**
 * Shipping types from cart rate quote and PDP estimate flows.
 * TODO: Verify full rateObj item schema from POST /shipping/getRate.
 */
export interface ShippingUserInfo extends GeoFields {
  firstName?: string;
  lastName?: string;
  fname?: string;
  lname?: string;
  email?: string;
  company?: string;
  country?: string;
  state?: string;
  countryCode?: string;
  stateCode?: string;
  city?: string;
  streetAddress?: string;
  zipcode?: string;
  ZipCode?: string;
  moNumber?: string;
  information?: string;
}

export interface GetShippingRateRequest {
  cart: unknown;
  userInfo: ShippingUserInfo;
  userCountry?: string;
}

export interface ShippingRateOption {
  service_id?: string | number;
  rate?: number;
  currency?: string;
  carrier_name?: string;
  service_name?: string;
  /** Seller Delivery: amount in the seller's currency, plus what it was based on. */
  localCurrency?: string;
  currencyRate?: number;
  distance_km?: number;
  weight_kg?: number;
  transit_time_days?: number;
  /** Saved option id for the server-priced checkout (POST /checkout/quote). */
  quoteToken?: string;
  /** App only: the address this price is for (shippingAddressKey). */
  pricedFor?: string;
  /** App only: when we got this price (Date.now()). */
  pricedAt?: number;
}

export interface SellerDeliveryError {
  code?: string;
  message?: string;
}

export interface GetShippingRateResponse {
  rateObj?: ShippingRateOption[];
  /** Set when the seller only offers Seller Delivery and cannot deliver to this buyer. */
  sellerDeliveryError?: SellerDeliveryError | null;
  /** Set when this seller has no shipping option for the address (e.g. no international shipping). */
  shippingUnavailable?: { code?: string; message?: string } | null;
}

export interface ProductShippingEstimateRequest {
  seller: string;
  destinationCountry: string;
  weight?: number;
  length?: number;
  width?: number;
  height?: number;
  quantity?: number;
  price?: number | string;
  dispatchDays?: number | string;
}

export interface ProductShippingDestination {
  code: string;
  name: string;
}

export interface ProductShippingDestinationsResponse {
  destinations?: ProductShippingDestination[];
}

export interface ProductShippingEstimateCarrierResult {
  countryName?: string;
  productPriceCad?: number | string;
  shippingCostCad?: number | string;
  serviceName?: string;
  carrierName?: string;
  error?: string;
}

export interface ProductShippingEstimateResponse {
  estimate?: ProductShippingEstimateCarrierResult | null;
  freightComEstimate?: ProductShippingEstimateCarrierResult | null;
}

export interface UserSurchargeResponse {
  [key: string]: unknown;
}
