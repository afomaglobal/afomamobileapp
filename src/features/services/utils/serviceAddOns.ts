import type { Product } from '../../../services/types/product';
import type { UserPricingInfo } from '../../../services/pricing/types';
import { normalizeCurrencyCode, serviceUnitCad } from '../../../services/pricing/listingCurrencyDisplay';
import { isHourlyService } from './serviceTypes';
import type { ServiceAddOn, ServiceBookingAddOnSnapshot, ServiceBookingDetails } from '../types/service';

export function getActiveServiceAddOns(service: Product | null | undefined): ServiceAddOn[] {
  const list = service?.serviceDetails?.addOns;
  if (!Array.isArray(list)) {
    return [];
  }
  return list.filter((a) => a && a.active !== false && String(a.name || '').trim());
}

/**
 * Uses the full `price`: a service discount does not apply to its add-ons. When the viewer pays in
 * the listing currency, the result converts back to exactly the seller's amount.
 */
export function addOnPriceInCad(
  addonPrice: number | string | undefined,
  service: Product,
  viewer?: UserPricingInfo,
): number {
  const raw = parseFloat(String(addonPrice)) || 0;
  if (!raw) {
    return 0;
  }

  const currency = String(service?.currency || 'cad').toLowerCase();
  if (currency === 'cad') {
    return raw;
  }

  const viewerRate = parseFloat(String(viewer?.currencyRate ?? ''));
  if (normalizeCurrencyCode(viewer?.currency) === normalizeCurrencyCode(currency) && viewerRate > 0) {
    return parseFloat((raw / viewerRate).toFixed(8));
  }

  const cadBase = parseFloat(String(service?.price ?? service?.finalPrice ?? 0)) || 0;
  const listingBase = parseFloat(String(service?.currencyPrice));
  if (listingBase > 0 && cadBase > 0) {
    // Not rounded to cents: a cent of CAD is several naira.
    return parseFloat(((raw / listingBase) * cadBase).toFixed(6));
  }

  const rate = parseFloat(String(service?.currencyRate));
  if (rate > 0) {
    return parseFloat((raw * rate).toFixed(6));
  }

  return raw;
}

/** Price of one booking (or one seat) in CAD. `hours` only counts for an hourly service. */
export function computeServiceBookingTotal(
  service: Product,
  selectedAddOnIds: string[] = [],
  viewer?: UserPricingInfo,
  hours = 1,
): {
  base: number;
  addOnTotal: number;
  total: number;
  selectedAddOns: ServiceBookingAddOnSnapshot[];
  addOnExtraMinutes: number;
} {
  const base = serviceUnitCad(service, viewer) * (isHourlyService(service) ? hours : 1);
  const active = getActiveServiceAddOns(service);
  const ids = new Set(selectedAddOnIds.map(String));
  let addOnTotal = 0;
  let addOnExtraMinutes = 0;
  const selectedAddOns: ServiceBookingAddOnSnapshot[] = [];

  for (const addon of active) {
    const id = addon._id ? String(addon._id) : '';
    if (!id || !ids.has(id)) {
      continue;
    }
    const priceCad = addOnPriceInCad(addon.price, service, viewer);
    addOnTotal += priceCad;
    addOnExtraMinutes += Math.max(0, parseInt(String(addon.extraMinutes), 10) || 0);
    selectedAddOns.push({
      _id: id,
      name: addon.name,
      price: priceCad,
      extraMinutes: addon.extraMinutes,
    });
  }

  return {
    base,
    addOnTotal,
    total: parseFloat((base + addOnTotal).toFixed(8)),
    selectedAddOns,
    addOnExtraMinutes,
  };
}

/** Re-price a cart line's add-ons at today's rate, so they stay at the seller's exact amount. */
export function repriceBookingAddOns<T extends ServiceBookingDetails | null | undefined>(
  bookingDetails: T,
  service: Product,
  viewer: UserPricingInfo,
): T {
  if (!bookingDetails?.addOns?.length) {
    return bookingDetails;
  }
  const current = new Map(getActiveServiceAddOns(service).map((a) => [String(a._id), a]));
  const addOns = bookingDetails.addOns.map((a) => {
    const match = current.get(String(a?._id));
    return match ? { ...a, price: addOnPriceInCad(match.price, service, viewer) } : a;
  });
  return {
    ...bookingDetails,
    addOns,
    addOnsAmount: addOns.reduce((sum, a) => sum + (Number(a?.price) || 0), 0),
  };
}

export interface ServiceAddOnDraft {
  clientId: string;
  _id?: string;
  name: string;
  description?: string;
  price: string;
  extraMinutes?: string;
  active: boolean;
}

export function createEmptyServiceAddOn(): ServiceAddOnDraft {
  return {
    clientId: `addon_${Date.now()}`,
    name: '',
    description: '',
    price: '',
    extraMinutes: '',
    active: true,
  };
}

export function normalizeServiceAddOnsFromApi(addOns: unknown): ServiceAddOnDraft[] {
  if (!Array.isArray(addOns)) {
    return [];
  }
  return addOns.map((a, index) => ({
    clientId: a._id ? String(a._id) : `addon_${index}`,
    _id: a._id,
    name: a.name || '',
    description: a.description || '',
    price: a.price != null && a.price !== '' ? String(a.price) : '',
    extraMinutes:
      a.extraMinutes != null && a.extraMinutes !== '' ? String(a.extraMinutes) : '',
    active: a.active !== false,
  }));
}

const AMOUNT_PATTERN = /^\d+(\.\d+)?$/;
const WHOLE_PATTERN = /^\d+$/;

/** What is wrong with one add-on (web `addOnErrors`): a name; a price and minutes only if typed. */
export function serviceAddOnErrors(addOn: ServiceAddOnDraft): Partial<Record<'name' | 'price' | 'extraMinutes', string>> {
  const errors: Partial<Record<'name' | 'price' | 'extraMinutes', string>> = {};
  const price = String(addOn.price ?? '').trim();
  const minutes = String(addOn.extraMinutes ?? '').trim();
  if (!String(addOn.name ?? '').trim()) {
    errors.name = 'Fill this in';
  }
  if (price && Number(price) !== 0) {
    if (!AMOUNT_PATTERN.test(price)) {
      errors.price = 'Use numbers only';
    } else if (!(parseFloat(price) > 0)) {
      errors.price = 'Must be more than 0';
    }
  }
  if (minutes && !WHOLE_PATTERN.test(minutes)) {
    errors.extraMinutes = 'Use whole numbers only';
  }
  return errors;
}

/** Field errors for every add-on, keyed `addOn.<index>.<field>`. */
export function serviceAddOnsErrors(addOns: ServiceAddOnDraft[]): Record<string, string> {
  const errors: Record<string, string> = {};
  (addOns || []).forEach((addOn, index) => {
    for (const [field, message] of Object.entries(serviceAddOnErrors(addOn))) {
      if (message) {
        errors[`addOn.${index}.${field}`] = message;
      }
    }
  });
  return errors;
}

export function serializeServiceAddOnsForApi(addOns: ServiceAddOnDraft[]) {
  return (addOns || [])
    .filter((a) => String(a.name || '').trim())
    .map((a, sortOrder) => {
      const row: Record<string, unknown> = {
        name: String(a.name).trim(),
        description: String(a.description || '').trim(),
        price: parseFloat(a.price) || 0,
        extraMinutes: Math.max(0, parseInt(String(a.extraMinutes), 10) || 0),
        active: a.active !== false,
        sortOrder,
      };
      if (a._id) {
        row._id = a._id;
      }
      return row;
    });
}

export function computeEffectiveServiceDurationMinutes(
  service: Product,
  addOnExtraMinutes = 0,
  hours = 1,
): number {
  const base = isHourlyService(service)
    ? hours * 60
    : parseInt(String(service?.serviceDetails?.durationMinutes), 10) || 60;
  const buffer = parseInt(String(service?.serviceDetails?.bufferMinutes), 10) || 0;
  return base + buffer + addOnExtraMinutes;
}
