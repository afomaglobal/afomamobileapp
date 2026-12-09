import type { ShippingRateOption } from '../../../services/types/shipping';

export const SYNTHETIC_SHIPPING_CARRIERS = [
  'Hand Delivery',
  'Free Hand Delivery',
  'Flat Rate Shipping',
  'Seller Delivery',
] as const;

export const SELLER_DELIVERY_CARRIER = 'Seller Delivery';

export function isSyntheticShippingCarrier(carrierName?: string | null): boolean {
  if (!carrierName?.trim()) {
    return false;
  }

  return SYNTHETIC_SHIPPING_CARRIERS.includes(
    carrierName.trim() as (typeof SYNTHETIC_SHIPPING_CARRIERS)[number],
  );
}

export function getShippingMethodTitle(option: ShippingRateOption): string {
  const carrier = option.carrier_name?.trim();

  if (carrier && isSyntheticShippingCarrier(carrier)) {
    // International Seller Delivery names the destination (country or zone).
    const destination = carrier === SELLER_DELIVERY_CARRIER ? option.service_name?.trim() : '';
    return destination ? `${carrier} - ${destination}` : carrier;
  }

  const service = option.service_name?.trim();
  if (service) {
    return carrier ? `${carrier} - ${service}` : service;
  }

  if (carrier) {
    return carrier;
  }

  return 'Shipping';
}

export function shouldShowShippingMethodPrice(
  option: ShippingRateOption,
  displayRate: number,
): boolean {
  if (option.carrier_name?.trim() === 'Free Hand Delivery') {
    return false;
  }

  if (isSyntheticShippingCarrier(option.carrier_name) && displayRate <= 0) {
    return false;
  }

  return true;
}

export function getShippingOptionId(sellerId: string, option: ShippingRateOption): string {
  return `${sellerId}:${String(option.service_id)}`;
}

export function formatShippingOptionLabel(option: ShippingRateOption): string {
  const rate = typeof option.rate === 'number' ? option.rate : 0;
  const currency = option.currency ?? 'CAD';
  const title = getShippingMethodTitle(option);

  if (isSyntheticShippingCarrier(option.carrier_name)) {
    // Seller-fulfilled methods have no tracking number.
    if (rate <= 0) {
      return `${title} · Non-Trackable`;
    }

    return `${title} · ${currency} ${rate.toFixed(2)} · Non-Trackable`;
  }

  const priceLabel = rate > 0 ? `${currency} ${rate.toFixed(2)}` : 'Free Shipping';
  const carrier = option.carrier_name ?? 'Carrier';
  const service = option.service_name ? ` - ${option.service_name}` : '';

  return `${priceLabel} (${carrier}${service})`;
}

export function normalizeShippingRate(option: ShippingRateOption): number {
  const rate = typeof option.rate === 'number' ? option.rate : 0;
  return Number.isFinite(rate) ? rate : 0;
}

/** Cheapest rate first — matches backend `rateObj` sort after buyer currency is applied. */
export function sortShippingOptionsByRate<T extends { rate: number }>(options: T[]): T[] {
  return [...options].sort((left, right) => left.rate - right.rate);
}

export function getCheapestShippingOption<T extends { rate: number }>(
  options: T[],
): T | undefined {
  return sortShippingOptionsByRate(options)[0];
}

/** Web cart multiplies API rates by buyer currencyRate before storing selections. */
export function applyShippingRateCurrency(
  option: ShippingRateOption,
  currencyRate = 1,
  currency = 'CAD',
): ShippingRateOption {
  // Seller Delivery: when the buyer views prices in the seller's currency, show exactly what the
  // seller entered instead of converting it to CAD and back.
  const localAmount = Number(option.currencyRate);
  const sameCurrency =
    Boolean(option.localCurrency) &&
    String(option.localCurrency).toLowerCase() === String(currency).toLowerCase() &&
    Number.isFinite(localAmount);
  const convertedRate = sameCurrency
    ? localAmount
    : parseFloat((normalizeShippingRate(option) * (currencyRate || 1)).toFixed(2));

  return {
    ...option,
    rate: convertedRate,
    currency,
  };
}

/** Seller Delivery snapshot fields to keep on the selected shipping service (sent to capture). */
export function sellerDeliverySnapshot(option?: ShippingRateOption | null): Partial<ShippingRateOption> {
  if (!option?.localCurrency) {
    return {};
  }

  return {
    localCurrency: option.localCurrency,
    currencyRate: option.currencyRate,
    ...(option.distance_km != null ? { distance_km: option.distance_km } : {}),
    ...(option.weight_kg != null ? { weight_kg: option.weight_kg } : {}),
  };
}
