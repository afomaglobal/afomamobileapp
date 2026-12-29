import { Country } from 'country-state-city';

import type { GeoFields } from '../../../../utils/geoFields';
import type { SellerProfile } from '../../types/sellerProfile';
import type {
  DefaultShippingZone,
  CoverageType,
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

/** "125000" as "125,000", for a box that isn't being typed in: while typing, a comma is a decimal point. */
export const groupThousands = (text: string): string => text.replace(/^\d+/, (whole) => whole.replace(/\B(?=(\d{3})+$)/g, ','));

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

/**
 * The pickup at the shop's own address, or null when the shop has no point on the map (web: lib/shopPickup.js).
 * The server moves it when the shop's address changes.
 */
export function pickupFromProfile(
  profile?: SellerProfile | null,
  point: (GeoFields & Pick<SellerDeliveryPickup, 'locationAccuracy'>) | null | undefined = profile,
): SellerDeliveryPickup | null {
  if (!profile || point?.latitude == null || point.longitude == null) {
    return null;
  }
  return {
    fromShop: true,
    address: [profile.streetAddress, profile.city, profile.state].filter(Boolean).join(', '),
    latitude: point.latitude,
    longitude: point.longitude,
    ...(point.locationAccuracy === 'approximate' ? { locationAccuracy: 'approximate' as const } : {}),
    placeId: point.googlePlaceId ?? '',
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

/** Names sellers see for each domestic coverage (the API keeps the coverage_type values). */
export const COVERAGE_NAMES: Record<CoverageType, string> = {
  local: 'Only in my state',
  selected: 'My state + states I choose',
  nationwide: 'All of Nigeria',
};

/**
 * Prices offered for each coverage (same as the backend): price per km only for "Only in my
 * state", because across the country it grows too large. Price by distance and flat rate everywhere.
 */
export const COVERAGE_METHODS: Record<CoverageType, DomesticPricingMethod[]> = {
  local: ['distance_bands', 'per_km', 'base_plus_km', 'flat'],
  selected: ['distance_bands', 'flat'],
  nationwide: ['distance_bands', 'flat'],
};

export function methodsFor(coverage?: CoverageType): DomesticPricingMethod[] {
  return COVERAGE_METHODS[coverage ?? 'nationwide'] ?? COVERAGE_METHODS.nationwide;
}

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
 * AFOMA prices (AFOMA Standard Seller Delivery), in naira. Admins change them on the website; the
 * app loads the live values (hooks/useAfomaStandardRates.ts). These example prices show until they
 * load. One set of distance bands for the whole country: the band price for the road distance +
 * each started 0.1 kg above included_weight_kg × extra_weight_fee, once per order. The last band
 * has no upper limit.
 */
export interface AfomaBand {
  max_km: number | null;
  price: number;
}
export interface AfomaStandardRates {
  bands: AfomaBand[];
  included_weight_kg: number;
  extra_weight_fee: number;
}
export const DEFAULT_AFOMA_STANDARD: AfomaStandardRates = {
  bands: [
    { max_km: 10, price: 1500 },
    { max_km: 50, price: 3000 },
    { max_km: 200, price: 6000 },
    { max_km: null, price: 10000 },
  ],
  included_weight_kg: 1,
  extra_weight_fee: 50,
};

export const naira = (n: number) => `₦${Number(n || 0).toLocaleString('en', { maximumFractionDigits: 2 })}`;
const km = (n: number | null | undefined) => Number(n || 0).toLocaleString('en', { maximumFractionDigits: 2 });

/** AFOMA fee in naira, or NaN when no band covers the distance. */
export function afomaFee(rates: AfomaStandardRates, distanceKm: number, weightKg: number): number {
  const d = Number(distanceKm) || 0;
  const band = rates.bands.find((b) => b.max_km == null || d <= Number(b.max_km));
  if (!band) return NaN;
  const overG = Math.round((Number(weightKg) || 0) * 1000) - Math.round((Number(rates.included_weight_kg) || 0) * 1000);
  const steps = overG > 0 ? Math.ceil(overG / 100) : 0;
  return Number(band.price) + steps * (Number(rates.extra_weight_fee) || 0);
}

/** "0–10 km", "10–50 km", "Over 200 km" for band i. */
export function afomaBandLabel(bands: AfomaBand[], i: number): string {
  const from = i === 0 ? 0 : Number(bands[i - 1].max_km) || 0;
  const to = bands[i].max_km;
  return to == null ? `Over ${km(from)} km` : `${km(from)}–${km(to)} km`;
}

/** "Price covers orders up to 1 kg, then ₦50 for every extra 0.1 kg" */
export function describeAfomaWeight(rates: AfomaStandardRates): string {
  const base = `Price covers orders up to ${km(rates.included_weight_kg)} kg`;
  return Number(rates.extra_weight_fee) > 0 ? `${base}, then ${naira(rates.extra_weight_fee)} for every extra 0.1 kg` : base;
}

/** "₦1,500 up to 10 km … ₦10,000 over 200 km" */
export function describeAfomaBands(rates: AfomaStandardRates): string {
  const { bands } = rates;
  if (!bands.length) return '';
  const first = bands[0];
  const last = bands[bands.length - 1];
  if (bands.length === 1) return `${naira(first.price)} for any distance`;
  return `${naira(first.price)} up to ${km(first.max_km)} km … ${naira(last.price)} ${
    last.max_km == null ? `over ${km(bands[bands.length - 2].max_km)} km` : `up to ${km(last.max_km)} km`
  }`;
}

export type DomesticStep = 'plan' | 'standard' | 'coverage' | 'pickup' | 'method' | 'rates' | 'review';

/** Steps for the chosen plan: AFOMA prices skip the coverage and price steps. */
export function domesticSteps(o: SellerDeliveryOptions, offerStandard: boolean): DomesticStep[] {
  if (o.rate_plan === 'afoma_standard') return ['plan', 'standard', 'review'];
  return [...(offerStandard ? (['plan'] as DomesticStep[]) : []), 'coverage', 'pickup', 'method', 'rates', 'review'];
}

export function validateDomesticStep(step: DomesticStep, o: SellerDeliveryOptions): string | null {
  if (step === 'plan' && o.rate_plan !== 'afoma_standard' && o.rate_plan !== 'own') {
    return 'Choose how you want to charge for delivery.';
  }
  if (step === 'coverage') {
    if (!o.coverage_type || !(o.coverage_type in COVERAGE_METHODS)) return 'Choose where you deliver.';
    if (o.coverage_type === 'local' && !(Number(o.local_radius_km) > 0)) {
      return 'Enter a delivery distance greater than 0 km.';
    }
  }
  if (step === 'pickup' && o.coverage_type === 'local' && !hasPickupPoint(o)) {
    return 'Local delivery needs your pickup location on the map.';
  }
  if (step === 'method' && needsDistance(o) && !hasPickupPoint(o)) {
    return 'This pricing needs your pickup location on the map. Choose flat-rate delivery, or go back and add your pickup address.';
  }
  if (step === 'method' && !methodsFor(o.coverage_type).includes(o.pricing_method as DomesticPricingMethod)) {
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

/**
 * Numbers instead of typed strings, and only the fields for the chosen method. `ownState`: the
 * seller's state, always covered by "My state + states I choose", so never saved in its list.
 */
export function finalizeDomesticOptions(o: SellerDeliveryOptions, ownState = ''): SellerDeliveryOptions {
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
    // Left-out states only apply to "All of Nigeria".
    excluded_states: o.coverage_type === 'nationwide' ? o.excluded_states ?? [] : [],
    pickup: o.pickup ?? null,
    pricing_method: o.pricing_method,
    // Always once per order: quantity counts through the order weight.
    charge_basis: 'per_order',
    included_weight_kg: includedWeightKg(o),
    extra_weight_fee: { currencyPrice: Number(o.extra_weight_fee?.currencyPrice) || 0 },
  };
  if (o.coverage_type === 'local') out.local_radius_km = Number(o.local_radius_km);
  if (o.coverage_type === 'selected') out.selected_states = (o.selected_states ?? []).filter((c) => c !== ownState);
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
  distance_bands: 'price by distance',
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
  if (o.rate_plan === 'afoma_standard') return `AFOMA prices · ${COVERAGE_NAMES.nationwide}`;
  const extraStates = o.selected_states?.length ?? 0;
  const coverage =
    o.coverage_type === 'local'
      ? `${COVERAGE_NAMES.local} · within ${o.local_radius_km} km`
      : o.coverage_type === 'selected'
        ? extraStates
          ? `My state + ${extraStates} ${extraStates === 1 ? 'state' : 'states'}`
          : 'My state only'
        : COVERAGE_NAMES.nationwide;
  const method = DOMESTIC_METHOD_LABEL[o.pricing_method ?? ''] ?? '';
  if (isWeightPricing(o)) return `${coverage} · ${method}`;
  const fee = Number(o.extra_weight_fee?.currencyPrice) || 0;
  const weight = fee > 0 ? ` · up to ${includedWeightKg(o)} kg, then ${formatAmount(fee, currency)} per 0.1 kg` : '';
  return `${coverage} · ${method}${weight}`;
}

/* ------------------------------ Ranges ------------------------------ */

export type RangeLimit = 'max_km' | 'max_kg';
export type PriceRange = MoneyPair & Partial<Record<RangeLimit, string | number | null>>;

/** Where a range starts: the end of the one before it. */
export const rangeFrom = (ranges: PriceRange[], i: number, key: RangeLimit): number =>
  i > 0 ? Number(ranges[i - 1]?.[key]) || 0 : 0;

/** "0–10 km", or "Over 10 km" for the last range without a limit. */
export function rangeLabel(ranges: PriceRange[], i: number, key: RangeLimit): string {
  const unit = key === 'max_km' ? 'km' : 'kg';
  const from = rangeFrom(ranges, i, key);
  const to = ranges[i][key];
  return to == null ? `Over ${from} ${unit}` : `${from}–${to} ${unit}`;
}

/** How far a new range reaches. */
const RANGE_STEP: Record<RangeLimit, number> = { max_km: 10, max_kg: 5 };

/** A new last range. One without a limit gets one, and the new range takes its place. */
export function addRange(ranges: PriceRange[], key: RangeLimit): PriceRange[] {
  const last = ranges.length - 1;
  const open = last >= 0 && ranges[last][key] == null;
  const added: PriceRange = { currencyPrice: '' };
  return open
    ? [...setNoLimit(ranges, key, false), { ...added, [key]: null }]
    : [...ranges, { ...added, [key]: rangeFrom(ranges, last + 1, key) + RANGE_STEP[key] }];
}

/** The last range without a limit, or with one again. */
export function setNoLimit(ranges: PriceRange[], key: RangeLimit, noLimit: boolean): PriceRange[] {
  const last = ranges.length - 1;
  const limit = noLimit ? null : rangeFrom(ranges, last, key) + RANGE_STEP[key];
  return ranges.map((range, i) => (i === last ? { ...range, [key]: limit } : range));
}
