import { roundDisplayAmount } from '../../../services/pricing/listingCurrencyDisplay';
import type { UserPricingInfo } from '../../../services/pricing/types';
import { calculateSurcharge } from '../../../services/pricing/pricingUtils';
import type { CartLineItem, CartMap } from '../../../services/types/cart';
import type { Product } from '../../../services/types/product';
import type { VariationAttributeSelection } from '../../products/utils/productVariations';
import { getCartUnitPriceCad } from '../../products/utils/productDisplay';
import { repriceBookingAddOns } from '../../services/utils/serviceAddOns';
import { earlyBirdLineTotal, serviceLineUnitCad } from '../../services/utils/serviceTypes';
import { isCartLineShippable } from '../../checkout/utils/buildCheckoutOrderPayload';
import { getProductSellerId } from '../../checkout/utils/cartShipping';

/** Units the AFOMA surcharge is paid on. */
const shippedUnits = (lines: CartLineItem[]): number =>
  lines
    .filter(isCartLineShippable)
    .reduce((sum, line) => sum + (parseFloat(String(line.orderQuantiy)) || 0), 0);

function resolveBuyerCountry(userInfo: UserPricingInfo, override?: string): string {
  if (override?.trim()) {
    return override.trim();
  }

  const country = userInfo.country;
  if (typeof country === 'string') {
    return country.trim();
  }

  return '';
}

/**
 * International AFOMA shipping surcharge (CAD) for one seller group.
 * Mirrors web `getInternationalDeductedCadForSellerGroup`.
 */
export function getInternationalDeductedCadForSellerGroup(
  products: CartLineItem[],
  userInfo: UserPricingInfo,
  buyerCountryOverride?: string,
): number {
  if (!Array.isArray(products) || products.length === 0) {
    return 0;
  }

  // Seller Delivery is charged in full, so its buyers never pay the AFOMA surcharge.
  if (products.some((item) => item.shippingService?.carrier_name === 'Seller Delivery')) {
    return 0;
  }

  const userSurcharge = userInfo.surCharge ?? {};
  const buyerCountry = resolveBuyerCountry(userInfo, buyerCountryOverride);

  const item = products.find(isCartLineShippable);
  if (
    item &&
      (item.productData?.seller?.shippingConfigId as Record<string, any> | undefined)?.international
        ?.afoma_shipping &&
      item.productData?.seller?.country?.trim() !== buyerCountry
    ) {
    const surcharge =
      userSurcharge[`${item.productData?.seller?.country?.trim()}-${buyerCountry}`] ?? 0;
    // Per unit, like the listing price and the server quote: every shipped unit of this seller.
    return surcharge * shippedUnits(products);
  }

  return 0;
}

/** Cart row total in the user's display currency — aligns with home listing cards. */
export function getCartLineDisplayAmountUserCurrency(
  lineItem: CartLineItem,
  sellerGroupLines: CartLineItem[],
  userInfo: UserPricingInfo,
): number {
  const rate = parseFloat(String(userInfo.currencyRate ?? 1)) || 1;
  const deductedCad = getInternationalDeductedCadForSellerGroup(sellerGroupLines, userInfo);
  const lineCad = parseFloat(String(lineItem.totalAmount ?? 0));
  const qty = parseFloat(String(lineItem.orderQuantiy)) || 1;
  // The surcharge is per shipped unit (the same for every one of the seller's).
  const surchargeUnitCad =
    isCartLineShippable(lineItem) && deductedCad > 0 ? deductedCad / shippedUnits(sellerGroupLines) : 0;

  // Same as the product card and the server quote: the unit price rounds in the shopper's
  // currency (surcharge rounded on its own), then × quantity, so card × qty = cart = checkout.
  const currency = userInfo.currency;
  const surchargeUnit = surchargeUnitCad ? roundDisplayAmount(surchargeUnitCad * rate, currency) : 0;
  const early = earlyBirdLineTotal(lineItem, (cad) => roundDisplayAmount(cad * rate, currency));
  if (early != null) {
    return roundDisplayAmount(early, currency);
  }
  const unit = roundDisplayAmount((lineCad / qty) * rate + surchargeUnit, currency);
  return roundDisplayAmount(unit * qty, currency);
}

export function groupCartLinesBySeller(cart: CartMap): Map<string, CartLineItem[]> {
  const groups = new Map<string, CartLineItem[]>();

  for (const line of Object.values(cart)) {
    const sellerId = getProductSellerId(line.productData?.seller);
    if (!sellerId) {
      continue;
    }

    const existing = groups.get(sellerId);
    if (existing) {
      existing.push(line);
      continue;
    }

    groups.set(sellerId, [line]);
  }

  return groups;
}

/** CAD subtotal including proportional international surcharge per seller group. */
export function getCartSubtotalCad(cart: CartMap, userInfo: UserPricingInfo): number {
  const sellerGroups = groupCartLinesBySeller(cart);
  let subtotal = 0;

  for (const lines of sellerGroups.values()) {
    const groupSub = lines.reduce((sum, line) => sum + (line.totalAmount ?? 0), 0);
    subtotal += groupSub + getInternationalDeductedCadForSellerGroup(lines, userInfo);
  }

  // Unrounded CAD (as web), so the shopper-currency subtotal matches the seller's prices.
  return parseFloat(subtotal.toFixed(6));
}

/** Display subtotal in user currency — matches web cart summary "Item(s) total". */
export function getCartDisplaySubtotal(cart: CartMap, userInfo: UserPricingInfo): number {
  const rate = parseFloat(String(userInfo.currencyRate ?? 1)) || 1;
  return parseFloat((getCartSubtotalCad(cart, userInfo) * rate).toFixed(2));
}

export function getCartLineDisplayAmount(
  line: CartLineItem,
  cart: CartMap,
  userInfo: UserPricingInfo,
): number {
  const sellerId = getProductSellerId(line.productData?.seller);
  if (!sellerId) {
    const rate = parseFloat(String(userInfo.currencyRate ?? 1)) || 1;
    return roundDisplayAmount((line.totalAmount ?? 0) * rate, userInfo.currency);
  }

  const sellerGroupLines = groupCartLinesBySeller(cart).get(sellerId) ?? [line];
  return getCartLineDisplayAmountUserCurrency(line, sellerGroupLines, userInfo);
}

/**
 * The website used to save carts with the coupon already off the item's price. The coupon is taken off
 * when the cart is totalled, so put the full price back. Same as web `withoutSavedCoupon`.
 */
function withoutSavedCoupon({ couponCode, couponDiscount, ...product }: Product): Product {
  const off = Number(couponDiscount);
  return couponCode && off > 0 && product.finalPrice != null
    ? { ...product, finalPrice: Math.round((Number(product.finalPrice) + off) * 100) / 100 }
    : product;
}

/** Re-price cart line snapshots when geo/pricing context changes — mirrors web `syncCartLinePrices`. */
export function syncCartLinePrices(cart: CartMap, userInfo: UserPricingInfo): CartMap {
  const nextCart: CartMap = {};
  const safeCart =
    cart && typeof cart === 'object' && !Array.isArray(cart) ? cart : {};

  for (const [itemId, line] of Object.entries(safeCart)) {
    if (!line?.productData) {
      nextCart[itemId] = line;
      continue;
    }

    const pricedProducts = calculateSurcharge([withoutSavedCoupon(line.productData)], userInfo);
    const pricedProduct = pricedProducts[0] ?? line.productData;
    const qty = parseFloat(String(line.orderQuantiy)) || 1;
    const bookingDetails = userInfo.currency
      ? repriceBookingAddOns(line.bookingDetails, pricedProduct, userInfo)
      : line.bookingDetails;
    const unitCad = serviceLineUnitCad(
      getCartUnitPriceCad(
        pricedProduct,
        line.selectedVariations as VariationAttributeSelection[] | undefined,
        userInfo,
      ),
      bookingDetails,
      qty,
    );

    nextCart[itemId] = {
      ...line,
      ...(bookingDetails ? { bookingDetails } : null),
      productData: pricedProduct,
      basePrice: unitCad,
      totalAmount: parseFloat((unitCad * qty).toFixed(6)),
    };
  }

  return nextCart;
}

export function getSelectedCartDisplaySubtotal(
  cart: CartMap,
  selectedItemIds: Set<string>,
  userInfo: UserPricingInfo,
): number {
  return Array.from(selectedItemIds).reduce((sum, itemId) => {
    const line = cart[itemId];
    if (!line) {
      return sum;
    }

    return sum + getCartLineDisplayAmount(line, cart, userInfo);
  }, 0);
}
