/** Seller countries where domestic AFOMA Shipping is offered (same list as the website). */
export const AFOMA_DOMESTIC_SHIPPING_COUNTRIES = ['CA', 'US', 'NG'] as const;

/** Same rule as the website: needs a known seller country on the list. */
export function canEnableDomesticAfomaShipping(countryCode?: string | null): boolean {
  const cc = countryCode?.trim().toUpperCase();
  return Boolean(cc) && (AFOMA_DOMESTIC_SHIPPING_COUNTRIES as readonly string[]).includes(cc as string);
}

export type ShippingScope = 'domestic' | 'international';

/* ---------- Seller Delivery (same shape as the web and backend) ---------- */

/** Amount in the seller's store currency; the backend fills the CAD `price` on save. */
export interface MoneyPair {
  currencyPrice: number | string;
  price?: number;
}

export type CoverageType = 'local' | 'nationwide' | 'selected';
export type DomesticPricingMethod =
  | 'distance_bands'
  | 'per_km'
  | 'base_plus_km'
  | 'flat'
  | 'weight_bands'
  | 'base_plus_kg';
export type ChargeBasis = 'per_order' | 'per_item';
export type DestinationType = 'country' | 'zone' | 'rest';
export type InternationalPricingMethod = 'flat' | 'weight_bands' | 'base_plus_kg';

export interface DistanceBand extends MoneyPair {
  max_km: number | string | null;
}

export interface WeightBand extends MoneyPair {
  max_kg: number | string | null;
}

export interface SellerDeliveryPickup {
  /** The shop's own address. Without it: a separate pickup place, set before the setup used one address. */
  fromShop?: boolean;
  address?: string;
  latitude?: number;
  longitude?: number;
  placeId?: string;
  countryCode?: string;
  stateCode?: string;
  /** A typed address: "approximate" when only its city was found on the map. */
  locationAccuracy?: 'exact' | 'approximate';
}

export interface InternationalDestination {
  type: DestinationType;
  name: string;
  zone_key?: string | null;
  countries: string[];
  pricing_method: InternationalPricingMethod;
  charge_basis?: ChargeBasis;
  flat?: MoneyPair;
  weight_bands?: WeightBand[];
  base_fee?: MoneyPair;
  per_kg?: MoneyPair;
}

/** Domestic fields and international `destinations` share one object, as on the API. */
/** Domestic: AFOMA sets the prices, or the seller's own rates (missing = own, older configs). */
export type SellerDeliveryRatePlan = 'afoma_standard' | 'own';
export interface SellerDeliveryOptions {
  // domestic
  rate_plan?: SellerDeliveryRatePlan;
  /** Removed ("other states" pricing): older saved setups may still hold it; never sent. */
  other_states?: unknown;
  /** local: within local_radius_km, own state only; selected: own state + selected_states; nationwide: all but excluded_states. */
  coverage_type?: CoverageType;
  local_radius_km?: number | string;
  selected_states?: string[];
  excluded_states?: string[];
  pickup?: SellerDeliveryPickup | null;
  pricing_method?: DomesticPricingMethod | InternationalPricingMethod;
  charge_basis?: ChargeBasis;
  bands?: DistanceBand[];
  /** Domestic: the price covers orders up to this weight (0.5, 1, 2, 3 or 5 kg). */
  included_weight_kg?: number | string;
  /** Domestic: added for each extra 0.1 kg above included_weight_kg. */
  extra_weight_fee?: MoneyPair;
  /** Older domestic weight-only methods (still priced, no longer offered) and international. */
  weight_bands?: WeightBand[];
  per_km?: MoneyPair;
  per_kg?: MoneyPair;
  base_fee?: MoneyPair;
  flat?: MoneyPair;
  // international
  destinations?: InternationalDestination[];
}

export interface DefaultShippingZone {
  key: string;
  name: string;
  countries: string[];
}

export interface FlatRateOptionsForm {
  free_shipping: boolean;
  is_flat_rate: boolean;
  flat_rate_rate: string;
  additional_cost: string;
  is_flat_weighted: boolean;
  flat_rate_0_1: string;
  flat_rate_1_5: string;
  flat_rate_5_A: string;
}

export interface HandDeliveryOptionsForm {
  free_delivery: boolean;
  fee_rate: string;
}

export interface ShippingRegionFormState {
  afoma_shipping: boolean;
  flat_rate: boolean;
  flat_rate_options: FlatRateOptionsForm;
  hand_delivery: boolean;
  hand_delivery_options: HandDeliveryOptionsForm;
  /** Seller Delivery (replaces flat rate and hand delivery). Options are kept in the API shape. */
  seller_delivery: boolean;
  seller_delivery_options: SellerDeliveryOptions | null;
}

export interface SellerShippingFormState {
  currency: string;
  domestic: ShippingRegionFormState;
  international: ShippingRegionFormState;
}

export interface SellerShippingRegionOptions {
  seller_delivery?: boolean;
  seller_delivery_options?: SellerDeliveryOptions | null;
  flat_rate?: boolean;
  afoma_shipping?: boolean;
  hand_delivery?: boolean;
  hand_delivery_options?: {
    free_delivery?: boolean;
    fee_rate?: number | null;
  };
  flat_rate_options?: {
    free_shipping?: boolean;
    is_flat_rate?: boolean;
    flat_rate_rate?: number | null;
    additional_cost?: number | null;
    is_flat_weighted?: boolean;
    flat_rate_0_1?: number | null;
    flat_rate_1_5?: number | null;
    flat_rate_5_A?: number | null;
  };
}

export interface SellerShippingConfig {
  _id?: string;
  sellerId?: string;
  currency?: string;
  conversion_rate?: number | string;
  domestic?: SellerShippingRegionOptions;
  international?: SellerShippingRegionOptions;
}

export interface SaveSellerShippingConfigRequest {
  _id?: string;
  sellerId: string;
  currency?: string;
  conversion_rate?: number | string;
  domestic?: SellerShippingRegionOptions;
  international?: SellerShippingRegionOptions;
  profileSetup?: {
    currency?: boolean;
    domesticShipping?: boolean;
    internationalShipping?: boolean;
  };
}

export interface ShippingValidationResult {
  valid: boolean;
  message?: string;
  domesticError?: string;
  internationalError?: string;
}
