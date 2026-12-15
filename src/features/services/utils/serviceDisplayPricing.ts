import type { Product } from '../../../services/types/product';
import type { UserPricingInfo } from '../../../services/pricing/types';
import { servicePriceSuffix } from './serviceTypes';
import { roundDisplayAmount, serviceUnitCad } from '../../../services/pricing/listingCurrencyDisplay';

export function formatServiceAmount(price: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(price) || 0);
}

export function getServiceDisplayPricing(service: Product | null | undefined, userInfo?: UserPricingInfo) {
  const currencyLabel = (userInfo?.currency || 'CAD').toUpperCase();
  const conversionRate = userInfo?.currencyRate ?? 1;
  const priceType = service?.serviceDetails?.priceType || 'fixed';
  const show = (cad: number) => roundDisplayAmount(cad * conversionRate, currencyLabel);
  const viewer = { currency: currencyLabel, currencyRate: conversionRate };
  const displayPrice = service ? show(serviceUnitCad(service, viewer)) : 0;
  const fullPrice = service
    ? show(serviceUnitCad({ ...service, finalPrice: service.price, discountCode: undefined }, viewer))
    : 0;
  const discount = Number(service?.discountCode);
  const onSale = discount > 0 && discount < 100 && fullPrice > displayPrice;
  const pricePrefix = priceType === 'from' ? 'From ' : '';

  return {
    currencyLabel,
    conversionRate,
    displayPrice,
    /** Price before the discount; undefined when the service is not discounted. */
    compareAtPrice: onSale ? fullPrice : undefined,
    discountPercent: onSale ? discount : undefined,
    pricePrefix,
    priceSuffix: servicePriceSuffix(service),
    priceType,
  };
}

/** Price after the discount, or null when there is nothing to show yet. */
export function discountedServicePrice(price: string, discountCode: string): number | null {
  const amount = parseFloat(price);
  const percent = parseFloat(discountCode);
  if (!(amount > 0) || !(percent > 0) || percent >= 100) {
    return null;
  }
  return Math.round(amount * (1 - percent / 100) * 100) / 100;
}

export function formatServicePriceLabel(
  currencyLabel: string,
  amount: number,
  options: { prefix?: string; suffix?: string } = {},
): string {
  return `${options.prefix ?? ''}${currencyLabel} ${formatServiceAmount(amount)}${options.suffix ?? ''}`;
}
