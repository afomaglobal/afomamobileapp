import { Country } from 'country-state-city';

import type { SellerProfile } from '../../types/sellerProfile';
import type {
  DefaultShippingZone,
  DistanceBand,
  DomesticPricingMethod,
  InternationalDestination,
  InternationalPricingMethod,
  MoneyPair,
  SellerDeliveryOptions,
  SellerDeliveryPickup,
  WeightBand,
} from '../types/sellerShipping';

/**
 * Seller Delivery helpers shared by the domestic and international setup sheets.
 * Rules mirror the web wizards; the backend (`helpers/sellerDelivery.js`) is the source of truth.
 */

const EUROPE = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV',
  'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'GB', 'CH', 'NO', 'IS', 'LI',
];

/** Used only when `/seller/shipping-config/zones/default` cannot be reached. */
export const FALLBACK_DEFAULT_ZONES: DefaultShippingZone[] = [
  { key: 'us', name: 'United States', countries: ['US'] },
  { key: 'ca', name: 'Canada', countries: ['CA'] },
  { key: 'europe', name: 'Europe', countries: EUROPE },
];

export const REST_OF_WORLD_NAME = 'All other countries';

export function countryName(code: string): string {
  return Country.getCountryByCode(code)?.name ?? code;
}

export function formatAmount(value: unknown, currency: string): string {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return '–';
  }
  return `${currency.toUpperCase()} ${n.toLocaleString('en', { maximumFractionDigits: 2 })}`;
}

/** Keep digits and one decimal point while typing. */
export function cleanDecimal(text: string): string {
  const cleaned = text.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const [whole, ...rest] = cleaned.split('.');
  return rest.length ? `${whole}.${rest.join('')}` : whole;
}

export function moneyText(pair?: MoneyPair | null): string {
  const v = pair?.currencyPrice;
  return v == null ? '' : String(v);
}

/** A filled amount: not empty and zero or more (or greater than zero when `positive`). */
export function isFilled(pair?: MoneyPair | null, positive = false): boolean {
  const text = moneyText(pair).trim();
  if (!text) {
    return false;
  }
  const n = Number(text);
  return Number.isFinite(n) && (positive ? n > 0 : n >= 0);
}

const toNumberPair = (pair?: MoneyPair | null): MoneyPair => ({
  currencyPrice: Number(moneyText(pair)),
});

const toLimit = (v: number | string | null | undefined): number | null =>
  v == null || String(v).trim() === '' ? null : Number(v);

/* ---------------------------- Domestic ---------------------------- */

export function pickupFromProfile(profile?: SellerProfile | null): SellerDeliveryPickup | null {
  if (!profile || profile.latitude == null || profile.longitude == null) {
    return null;
  }
  return {
    address: [profile.streetAddress, profile.city, profile.state].filter(Boolean).join(', '),
    latitude: profile.latitude,
    longitude: profile.longitude,
    placeId: profile.googlePlaceId ?? '',
    countryCode: profile.countryCode ?? '',
    stateCode: profile.stateCode ?? '',
  };
}

export function defaultDomesticOptions(profile?: SellerProfile | null): SellerDeliveryOptions {
  return {
    coverage_type: 'nationwide',
    selected_states: [],
    excluded_states: [],
    local_radius_km: '',
    pickup: pickupFromProfile(profile),
    pricing_method: 'distance_bands',
    charge_basis: 'per_order',
    bands: [
      { max_km: 10, currencyPrice: '' },
      { max_km: 20, currencyPrice: '' },
      { max_km: null, currencyPrice: '' },
    ],
    per_km: { currencyPrice: '' },
    base_fee: { currencyPrice: '' },
    flat: { currencyPrice: '' },
    included_weight_kg: DEFAULT_INCLUDED_WEIGHT_KG,
    extra_weight_fee: { currencyPrice: '' },
  };
}

/**
 * Standard domestic weight rule (same as the backend and web): the distance or flat price covers
 * the order up to one of these weights, then each started 0.1 kg above it adds extra_weight_fee.
 * Always charged once per order; quantity counts through the order weight.
 */
export const INCLUDED_WEIGHT_OPTIONS_KG = [0.5, 1, 2, 3, 5] as const;
export const DEFAULT_INCLUDED_WEIGHT_KG = 1;

/** Methods sellers can choose for domestic delivery. */
export const OFFERED_DOMESTIC_METHODS: DomesticPricingMethod[] = ['distance_bands', 'per_km', 'base_plus_km', 'flat'];

export function includedWeightKg(o: SellerDeliveryOptions): number {
  const v = Number(o.included_weight_kg);
  return (INCLUDED_WEIGHT_OPTIONS_KG as readonly number[]).includes(v) ? v : DEFAULT_INCLUDED_WEIGHT_KG;
}

/** Started 0.1 kg steps above the included weight (whole grams, like the backend). */
export function extraWeightSteps(weightKg: number, includedKg: number): number {
  const over = Math.round(weightKg * 1000) - Math.round(includedKg * 1000);
  return over > 0 ? Math.ceil(over / 100) : 0;
}

/** Older domestic weight-only methods: priced on total weight, no road distance. No longer offered. */
export function isWeightPricing(o: SellerDeliveryOptions): boolean {
  return o.pricing_method === 'weight_bands' || o.pricing_method === 'base_plus_kg';
}

export function hasPickupPoint(o: SellerDeliveryOptions): boolean {
  return o.pickup?.latitude != null && o.pickup?.longitude != null;
}

/** Same rule as the backend: distance pricing (or local coverage) needs road distance; flat and weight don't. */
export function needsDistance(o: SellerDeliveryOptions): boolean {
  return (o.pricing_method !== 'flat' && !isWeightPricing(o)) || o.coverage_type === 'local';
}

/**
 * AFOMA Standard Seller Delivery rates, in naira. Admins change them on the website; the app
 * loads the live values (hooks/useAfomaStandardRates.ts). These defaults show until they load.
 * Each zone: distance × per_km + each started 0.1 kg above included_weight_kg × extra_weight_fee,
 * once per order (extra_weight_per_km 0) or for every started extra_weight_per_km of distance.
 */
export interface AfomaZoneRates {
  per_km: number;
  included_weight_kg: number;
  extra_weight_fee: number;
  extra_weight_per_km: number;
}
export interface AfomaStandardRates {
  same_state: AfomaZoneRates;
  other_states: AfomaZoneRates;
}
export const DEFAULT_AFOMA_STANDARD: AfomaStandardRates = {
  same_state: { per_km: 260, included_weight_kg: 1, extra_weight_fee: 10, extra_weight_per_km: 0 },
  other_states: { per_km: 15, included_weight_kg: 1, extra_weight_fee: 5, extra_weight_per_km: 100 },
};

/** AFOMA Standard fee in naira for one zone. */
export function afomaZoneFee(zone: AfomaZoneRates, distanceKm: number, weightKg: number): number {
  const overG = Math.round((Number(weightKg) || 0) * 1000) - Math.round((Number(zone.included_weight_kg) || 0) * 1000);
  const steps = overG > 0 ? Math.ceil(overG / 100) : 0;
  const per = Number(zone.extra_weight_per_km) || 0;
  const km = Number(distanceKm) || 0;
  const blocks = per > 0 && km > 0 ? Math.ceil(Math.round(km * 1000) / Math.round(per * 1000)) : 1;
  return Math.ceil(km * zone.per_km + blocks * steps * zone.extra_weight_fee - 1e-9);
}

export const naira = (n: number) => `₦${Number(n || 0).toLocaleString('en', { maximumFractionDigits: 2 })}`;

/** "₦15 per km, covers up to 1 kg, then ₦5 per extra 0.1 kg for every 100 km" */
export function describeZone(zone: AfomaZoneRates): string {
  const extra =
    zone.extra_weight_fee > 0
      ? `, then ${naira(zone.extra_weight_fee)} per extra 0.1 kg${
          zone.extra_weight_per_km > 0 ? ` for every ${Number(zone.extra_weight_per_km).toLocaleString('en')} km` : ''
        }`
      : '';
  return `${naira(zone.per_km)} per km, covers up to ${zone.included_weight_kg} kg${extra}`;
}

export type DomesticStep = 'plan' | 'standard' | 'coverage' | 'pickup' | 'method' | 'rates' | 'other' | 'review';

/** Steps for the chosen plan: AFOMA Standard skips the rate steps; local coverage skips other states. */
export function domesticSteps(o: SellerDeliveryOptions, offerStandard: boolean): DomesticStep[] {
  if (o.rate_plan === 'afoma_standard') return ['plan', 'standard', 'review'];
  return [
    ...(offerStandard ? (['plan'] as DomesticStep[]) : []),
    'coverage',
    'pickup',
    'method',
    'rates',
    ...(o.coverage_type === 'local' ? [] : (['other'] as DomesticStep[])),
    'review',
  ];
}

export function validateDomesticStep(step: DomesticStep, o: SellerDeliveryOptions): string | null {
  if (step === 'plan' && o.rate_plan !== 'afoma_standard' && o.rate_plan !== 'own') {
    return 'Choose how you want to charge for delivery.';
  }
  if (step === 'other') {
    const mode = o.other_states?.mode;
    if (mode !== 'own' && mode !== 'afoma' && mode !== 'none') return 'Choose how you charge buyers in other states.';
    if (mode === 'own' && (!isFilled(o.other_states?.first_kg) || !isFilled(o.other_states?.per_extra_kg))) {
      return 'Enter the price for the first 1 kg and for each extra kg.';
    }
  }
  if (step === 'coverage') {
    if (o.coverage_type === 'local' && !(Number(o.local_radius_km) > 0)) {
      return 'Enter a delivery radius greater than 0 km.';
    }
    if (o.coverage_type === 'selected' && !o.selected_states?.length) {
      return 'Select at least one state.';
    }
  }
  if (step === 'pickup' && o.coverage_type === 'local' && !hasPickupPoint(o)) {
    return 'Local delivery needs your pickup location on the map.';
  }
  if (step === 'method' && needsDistance(o) && !hasPickupPoint(o)) {
    return 'This pricing needs your pickup location on the map. Choose flat-rate delivery, or set your store address on the AFOMA website first.';
  }
  if (step === 'method' && !OFFERED_DOMESTIC_METHODS.includes(o.pricing_method as DomesticPricingMethod)) {
    return 'Choose how you charge for delivery.';
  }
  if (step === 'rates') {
    if (!(INCLUDED_WEIGHT_OPTIONS_KG as readonly number[]).includes(Number(o.included_weight_kg))) {
      return 'Choose how much weight your price covers.';
    }
    if (o.pricing_method === 'flat' && !isFilled(o.flat)) return 'Enter your delivery charge.';
    if (o.pricing_method === 'per_km' && !isFilled(o.per_km, true)) {
      return 'Enter a price per kilometre greater than 0.';
    }
    if (o.pricing_method === 'base_plus_km' && (!isFilled(o.base_fee) || !isFilled(o.per_km))) {
      return 'Enter the base fee and price per kilometre.';
    }
    if (o.pricing_method === 'distance_bands') {
      return validateBandList(o.bands ?? [], 'max_km', 'km', 'distance range');
    }
  }
  return null;
}

function validateBandList(
  bands: Array<DistanceBand | WeightBand>,
  key: 'max_km' | 'max_kg',
  unit: string,
  label: string,
): string | null {
  if (!bands.length) return `Add at least one ${label}.`;
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i] as unknown as Record<string, number | string | null>;
    const limit = toLimit(b[key]);
    const prev = i ? toLimit((bands[i - 1] as unknown as Record<string, number | string | null>)[key]) : 0;
    if (!isFilled(bands[i])) return `Enter a fee for ${label} ${i + 1}.`;
    if (limit == null && i !== bands.length - 1) return `Only the last ${label} can be open-ended.`;
    if (limit != null && !(limit > (prev ?? 0))) {
      return `${label[0].toUpperCase()}${label.slice(1)} ${i + 1} must be higher than ${i ? `range ${i}` : `0 ${unit}`}.`;
    }
  }
  return null;
}

/** Numbers instead of typed strings, and only the fields for the chosen method. */
export function finalizeDomesticOptions(o: SellerDeliveryOptions): SellerDeliveryOptions {
  if (o.rate_plan === 'afoma_standard') {
    // AFOMA sets the prices: only the plan, coverage and pickup are saved.
    return {
      rate_plan: 'afoma_standard',
      coverage_type: 'nationwide',
      excluded_states: o.excluded_states ?? [],
      pickup: o.pickup ?? null,
      charge_basis: 'per_order',
    };
  }
  const out: SellerDeliveryOptions = {
    rate_plan: 'own',
    coverage_type: o.coverage_type,
    excluded_states: o.excluded_states ?? [],
    pickup: o.pickup ?? null,
    pricing_method: o.pricing_method,
    // Always once per order: quantity counts through the order weight.
    charge_basis: 'per_order',
    included_weight_kg: includedWeightKg(o),
    extra_weight_fee: { currencyPrice: Number(o.extra_weight_fee?.currencyPrice) || 0 },
  };
  if (o.coverage_type !== 'local' && o.other_states?.mode) {
    const mode = o.other_states.mode;
    out.other_states =
      mode === 'own'
        ? { mode, first_kg: toNumberPair(o.other_states.first_kg), per_extra_kg: toNumberPair(o.other_states.per_extra_kg) }
        : { mode };
  }
  if (o.coverage_type === 'local') out.local_radius_km = Number(o.local_radius_km);
  if (o.coverage_type === 'selected') out.selected_states = o.selected_states ?? [];
  if (o.pricing_method === 'flat') out.flat = toNumberPair(o.flat);
  if (o.pricing_method === 'per_km') out.per_km = toNumberPair(o.per_km);
  if (o.pricing_method === 'base_plus_km') {
    out.base_fee = toNumberPair(o.base_fee);
    out.per_km = toNumberPair(o.per_km);
  }
  if (o.pricing_method === 'distance_bands') {
    out.bands = (o.bands ?? []).map((b) => ({ max_km: toLimit(b.max_km), currencyPrice: Number(b.currencyPrice) }));
  }
  return out;
}

/* -------------------------- International ------------------------- */

export function emptyDestinationPricing(): Pick<
  InternationalDestination,
  'pricing_method' | 'charge_basis' | 'flat' | 'weight_bands' | 'base_fee' | 'per_kg'
> {
  return {
    pricing_method: 'flat',
    charge_basis: 'per_order',
    flat: { currencyPrice: '' },
    weight_bands: [
      { max_kg: 1, currencyPrice: '' },
      { max_kg: 5, currencyPrice: '' },
      { max_kg: null, currencyPrice: '' },
    ],
    base_fee: { currencyPrice: '' },
    per_kg: { currencyPrice: '' },
  };
}

/** Destinations from saved options; an old `{ flat }` config becomes one "All other countries" entry. */
export function destinationsFromOptions(o?: SellerDeliveryOptions | null): InternationalDestination[] {
  if (!o) return [];
  if (Array.isArray(o.destinations)) {
    return o.destinations.map((d) => ({ ...emptyDestinationPricing(), ...d }));
  }
  if (o.flat) {
    return [
      {
        ...emptyDestinationPricing(),
        type: 'rest',
        name: REST_OF_WORLD_NAME,
        countries: [],
        pricing_method: 'flat',
        charge_basis: o.charge_basis ?? 'per_order',
        flat: o.flat,
      },
    ];
  }
  return [];
}

/** Country → names of every destination that includes it (more than one = overlap). */
export function findOverlaps(destinations: InternationalDestination[]): Map<string, string[]> {
  const owners = new Map<string, string[]>();
  for (const d of destinations) {
    if (d.type === 'rest') continue;
    for (const c of d.countries) {
      owners.set(c, [...(owners.get(c) ?? []), d.name || 'Unnamed group']);
    }
  }
  return new Map([...owners].filter(([, names]) => names.length > 1));
}

export function validateDestinationList(destinations: InternationalDestination[]): string | null {
  if (!destinations.length) return 'Add at least one country you ship to.';
  for (const d of destinations) {
    if (d.type !== 'rest' && !d.name.trim()) return 'Give each group of countries a name.';
    if (d.type === 'zone' && !d.countries.length) return `${d.name}: add at least one country to this group.`;
  }
  const overlaps = findOverlaps(destinations);
  if (overlaps.size) {
    const [code, names] = [...overlaps][0];
    return `${countryName(code)} is in both "${names[0]}" and "${names[1]}". A country can only be in one place.`;
  }
  if (destinations.filter((d) => d.type === 'rest').length > 1) {
    return 'Only one "All other countries" destination is allowed.';
  }
  return null;
}

export function validateDestinationPricing(d: InternationalDestination): string | null {
  if (d.pricing_method === 'flat' && !isFilled(d.flat)) return `${d.name}: enter a delivery charge.`;
  if (d.pricing_method === 'base_plus_kg') {
    if (!isFilled(d.base_fee)) return `${d.name}: enter a base fee.`;
    if (!isFilled(d.per_kg, true)) return `${d.name}: enter a price per kg greater than 0.`;
  }
  if (d.pricing_method === 'weight_bands') {
    const msg = validateBandList(d.weight_bands ?? [], 'max_kg', 'kg', 'weight range');
    return msg ? `${d.name}: ${msg}` : null;
  }
  return null;
}

export function finalizeInternationalOptions(destinations: InternationalDestination[]): SellerDeliveryOptions {
  return {
    destinations: destinations.map((d) => {
      const out: InternationalDestination = {
        type: d.type,
        name: d.type === 'rest' ? d.name || REST_OF_WORLD_NAME : d.name.trim(),
        zone_key: d.zone_key ?? null,
        countries: d.type === 'rest' ? [] : d.countries,
        pricing_method: d.pricing_method,
      };
      if (d.pricing_method === 'flat') {
        out.flat = toNumberPair(d.flat);
        out.charge_basis = d.charge_basis === 'per_item' ? 'per_item' : 'per_order';
      } else if (d.pricing_method === 'weight_bands') {
        out.weight_bands = (d.weight_bands ?? []).map((b) => ({
          max_kg: toLimit(b.max_kg),
          currencyPrice: Number(b.currencyPrice),
        }));
      } else {
        out.base_fee = toNumberPair(d.base_fee);
        out.per_kg = toNumberPair(d.per_kg);
      }
      return out;
    }),
  };
}

export const INTERNATIONAL_METHOD_LABEL: Record<InternationalPricingMethod, string> = {
  flat: 'Flat fee',
  weight_bands: 'By weight',
  base_plus_kg: 'Base + per kg',
};

/* ----------------------------- Summary ---------------------------- */

const DOMESTIC_METHOD_LABEL: Record<string, string> = {
  distance_bands: 'distance bands',
  per_km: 'price per km',
  base_plus_km: 'base fee + per km',
  flat: 'flat rate',
  weight_bands: 'by weight',
  base_plus_kg: 'base fee + per kg',
};

export function sellerDeliverySummary(
  o: SellerDeliveryOptions | null | undefined,
  scope: 'domestic' | 'international',
  currency: string,
): string {
  if (!o) return 'Not set up';
  if (scope === 'international') {
    if (!Array.isArray(o.destinations)) {
      return `All countries · flat fee ${formatAmount(o.flat?.currencyPrice ?? 0, currency)}`;
    }
    const names = o.destinations.map((d) => d.name);
    return `Ships to: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` +${names.length - 3} more` : ''}`;
  }
  if (o.rate_plan === 'afoma_standard') return 'AFOMA Standard rates · nationwide';
  const coverage =
    o.coverage_type === 'local'
      ? `Local · ${o.local_radius_km} km`
      : o.coverage_type === 'selected'
        ? `${o.selected_states?.length ?? 0} states`
        : 'Nationwide';
  const method = DOMESTIC_METHOD_LABEL[o.pricing_method ?? ''] ?? '';
  if (isWeightPricing(o)) return `${coverage} · ${method}`;
  const fee = Number(o.extra_weight_fee?.currencyPrice) || 0;
  const weight = fee > 0 ? ` · up to ${includedWeightKg(o)} kg, then ${formatAmount(fee, currency)} per 0.1 kg` : '';
  const other =
    o.coverage_type === 'local'
      ? ''
      : ({ own: ' · other states by weight', afoma: " · other states at AFOMA's price", none: ' · own state only' } as Record<string, string>)[
          o.other_states?.mode ?? ''
        ] ?? '';
  return `${coverage} · ${method}${weight}${other}`;
}
