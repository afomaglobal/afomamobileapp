import type { CartMap } from '../../../services/types/cart';
import type { CheckoutIdentity } from '../types/checkoutIdentity';
import type { ShippingAddress } from '../types/shippingAddress';
import { groupCartBySeller } from './cartShipping';

/** The address a delivery price is for. Saved with each option: another address needs new prices. */
export function shippingAddressKey(address: ShippingAddress): string {
  return [address.country, address.state, address.city, address.zip, address.streetAddress]
    .map((part) => part?.trim().toLowerCase() ?? '')
    .join('|');
}

/** Stable key for shipping rate requests — ignores applied shipping selections on cart lines.
 * Rates are kept in the shopper's currency, so a new currency needs new rates. */
export function buildShippingRatesRequestKey(
  cart: CartMap,
  address: ShippingAddress,
  identity: CheckoutIdentity | null,
  canFetchRates: boolean,
  pricingCountry?: string,
  currency = 'CAD',
): string {
  if (!canFetchRates || !identity?.email?.trim()) {
    return 'disabled';
  }

  const cartSignature = groupCartBySeller(cart)
    .map((group) => {
      const lines = group.lines
        .filter((line) => line.productData?.productType !== 'Downloadable')
        .map((line) => {
          const productId = line.productData?._id ?? '';
          const quantity = line.orderQuantiy ?? 1;
          const variationSignature = (line.selectedVariations ?? [])
            .map((variation) => `${variation.attributeName}=${variation.attributeValue}`)
            .sort()
            .join(';');
          return `${productId}:${quantity}:${variationSignature}`;
        })
        .sort()
        .join(',');

      return `${group.sellerId}[${lines}]`;
    })
    .sort()
    .join('|');

  const addressSignature = [
    address.country,
    address.state,
    address.city,
    address.zip,
    address.streetAddress,
    identity.countryCode,
    identity.stateCode,
    identity.email?.trim(),
  ]
    .map((part) => part?.trim() ?? '')
    .join('|');

  return `${cartSignature}::${addressSignature}::${pricingCountry?.trim() ?? ''}::${currency.toUpperCase()}`;
}
