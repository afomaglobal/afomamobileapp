import type {
  CheckoutShippingOption,
  SellerShippingOptionsGroup,
} from '../hooks/useCheckoutShippingRates';
import { getCheapestShippingOption } from './formatShippingOption';

interface CachedShippingRates {
  groups: SellerShippingOptionsGroup[];
  selectedOptionBySeller: Record<string, string>;
}

/** Delivery prices are kept this long, as on the website. The server refuses one older than 2 hours. */
export const SHIPPING_RATES_MS = 30 * 60 * 1000;

/** Every price was got less than 30 minutes ago. One without a time (an older app, the website) doesn't count. */
export function shippingRatesAreFresh(groups: SellerShippingOptionsGroup[], now = Date.now()): boolean {
  return groups.every((group) =>
    group.options.every(({ option }) => {
      const age = now - (option.pricedAt ?? 0);
      return age >= 0 && age < SHIPPING_RATES_MS;
    }),
  );
}

const shippingRatesMemoryCache = new Map<string, CachedShippingRates>();

export function getCachedShippingRates(requestKey: string): CachedShippingRates | null {
  if (requestKey === 'disabled') {
    return null;
  }

  const cached = shippingRatesMemoryCache.get(requestKey);
  return cached && shippingRatesAreFresh(cached.groups) ? cached : null;
}

export function setCachedShippingRates(
  requestKey: string,
  groups: SellerShippingOptionsGroup[],
  selectedOptionBySeller: Record<string, string>,
): void {
  if (requestKey === 'disabled' || groups.length === 0) {
    return;
  }

  shippingRatesMemoryCache.set(requestKey, { groups, selectedOptionBySeller });
}

export function clearCachedShippingRates(): void {
  shippingRatesMemoryCache.clear();
}

export function mergeShippingRateGroup(
  current: SellerShippingOptionsGroup[],
  incoming: SellerShippingOptionsGroup,
): SellerShippingOptionsGroup[] {
  const withoutSeller = current.filter((group) => group.sellerId !== incoming.sellerId);
  return [...withoutSeller, incoming].sort((left, right) =>
    left.sellerName.localeCompare(right.sellerName),
  );
}

export function buildSelectedOptionsBySeller(
  groups: SellerShippingOptionsGroup[],
  current: Record<string, string>,
): Record<string, string> {
  const merged: Record<string, string> = {};

  for (const group of groups) {
    const selectedId = current[group.sellerId];
    const stillAvailable = group.options.some((option) => option.id === selectedId);
    const cheapest = getCheapestShippingOption(group.options);

    if (selectedId && stillAvailable) {
      merged[group.sellerId] = selectedId;
    } else if (cheapest) {
      merged[group.sellerId] = cheapest.id;
    }
  }

  return merged;
}

export type { CachedShippingRates };
