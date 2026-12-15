import { getCartByUserId, saveCart } from '../../../services/api/cartApi';
import { saveGuestCart } from '../../../services/storage/cartStorage';
import type { UserPricingInfo } from '../../../services/pricing/types';
import type { CartLineItem, CartMap, GetCartResponse } from '../../../services/types/cart';
import {
  findMatchingVariation,
  getVariationMaxQuantity,
  type SelectedAttributes,
  type VariationAttributeSelection,
} from '../../products/utils/productVariations';
import { invalidateCartShipping } from './applyShippingToCart';
import { setCartMemoryCache } from './cartMemoryCache';
import { notifyCartChanged } from './cartRefresh';
import { mergeProductIntoCart, parseMaxQuantity } from './cartLineMerge';
import { isServiceAppointmentLine } from '../../services/utils/serviceCartLine';
import { formatServiceAppointmentSummary, unitCadAtQuantity } from '../../services/utils/serviceTypes';

const ZERO_SHIPPING_RATES = {
  totalShippingRate: 0,
  fetchedShippingRate: 0,
} as const;

export function normalizeCartMap(cart: CartMap | null | undefined): CartMap {
  if (!cart || typeof cart !== 'object' || Array.isArray(cart)) {
    return {};
  }
  return cart;
}

export function calculateSubTotal(cart: CartMap): number {
  return Object.values(normalizeCartMap(cart)).reduce((sum, line) => sum + (line.totalAmount ?? 0), 0);
}

export function getCartEntries(cart: CartMap): Array<{ id: string; line: CartMap[string] }> {
  return Object.entries(normalizeCartMap(cart)).map(([id, line]) => ({ id, line }));
}

export function removeCartLine(cart: CartMap, itemId: string): CartMap {
  const nextCart = { ...cart };
  delete nextCart[itemId];
  return nextCart;
}

export function getCartItemCount(cart: CartMap): number {
  return Object.values(cart).reduce((sum, line) => sum + (line.orderQuantiy ?? 0), 0);
}

export function getCartLineAttributes(line: CartLineItem): string | undefined {
  if (isServiceAppointmentLine(line)) {
    const addOns = (line.bookingDetails?.addOns ?? []).map((a) => a.name).filter(Boolean).join(', ');
    return [formatServiceAppointmentSummary(line), addOns ? `Add-ons: ${addOns}` : undefined]
      .filter(Boolean)
      .join('\n') || undefined;
  }

  const values = line.selectedVariations
    ?.map((variation) => variation.attributeValue?.trim())
    .filter(Boolean);

  if (values?.length) {
    return values.join(' · ');
  }

  return undefined;
}

export function selectedVariationsToAttributes(
  selectedVariations: CartLineItem['selectedVariations'],
): SelectedAttributes {
  if (!selectedVariations?.length) {
    return {};
  }

  return selectedVariations.reduce<SelectedAttributes>((acc, variation) => {
    const attributeName = variation.attributeName?.trim();
    const attributeValue = variation.attributeValue?.trim();
    if (attributeName && attributeValue) {
      acc[attributeName] = attributeValue;
    }
    return acc;
  }, {});
}

export function replaceCartLineVariations(
  cart: CartMap,
  itemId: string,
  selectedVariations: VariationAttributeSelection[],
  userInfo: UserPricingInfo,
): { cart: CartMap; cartKey: string } {
  const line = cart[itemId];
  if (!line?.productData || line.productData.productType !== 'Customizable') {
    return { cart, cartKey: itemId };
  }

  const selectedAttributes = Object.fromEntries(
    selectedVariations.map((entry) => [entry.attributeName, entry.attributeValue]),
  );
  const matchingVariation = findMatchingVariation(line.productData.variations, selectedAttributes);
  const maxQuantity = getVariationMaxQuantity(matchingVariation) || matchingVariation?.quantity;
  const quantity = line.orderQuantiy ?? 1;
  const cartWithoutLine = removeCartLine(cart, itemId);

  const { cart: nextCart, prepared } = mergeProductIntoCart(cartWithoutLine, {
    product: line.productData,
    userInfo,
    quantity,
    selectedVariations,
    maxQuantity,
    mergeMode: 'set',
  });

  return { cart: nextCart, cartKey: prepared.cartKey };
}

export function updateCartLineQuantity(
  cart: CartMap,
  itemId: string,
  nextQuantity: number,
): CartMap {
  const line = cart[itemId];
  if (!line) {
    return cart;
  }

  if (line.productData?.productType === 'Downloadable') {
    return cart;
  }

  const maxQuantity = parseMaxQuantity(line.maxQuantity, line.productData?.quantity);
  const quantity = Math.max(1, Math.min(nextQuantity, maxQuantity));
  const unitPrice = unitCadAtQuantity(line, quantity);

  return {
    ...cart,
    [itemId]: {
      ...line,
      orderQuantiy: quantity,
      basePrice: unitPrice,
      totalAmount: parseFloat((unitPrice * quantity).toFixed(6)),
    },
  };
}

export async function persistCart(
  userId: string,
  cart: CartMap,
  existing?: Pick<GetCartResponse, 'totalShippingRate' | 'fetchedShippingRate'>,
): Promise<void> {
  await saveCart({
    user_id: userId,
    cart,
    subTotal: calculateSubTotal(cart),
    totalShippingRate: existing?.totalShippingRate ?? 0,
    fetchedShippingRate: existing?.fetchedShippingRate ?? 0,
  });
}

export async function loadUserCart(userId: string): Promise<GetCartResponse> {
  return getCartByUserId(userId);
}

export function removePurchasedCartLines(cart: CartMap, purchasedItemIds: string[]): CartMap {
  if (purchasedItemIds.length === 0) {
    return {};
  }

  const purchased = new Set(purchasedItemIds);
  const nextCart: CartMap = {};

  for (const [itemId, line] of Object.entries(cart)) {
    if (!purchased.has(itemId)) {
      nextCart[itemId] = line;
    }
  }

  return nextCart;
}

/** Writes cart to API (logged-in) or AsyncStorage (guest). Does not notify listeners. */
export async function writeCartToStorage(
  userId: string | undefined,
  cart: CartMap,
  shipping: Pick<GetCartResponse, 'totalShippingRate' | 'fetchedShippingRate'> = ZERO_SHIPPING_RATES,
): Promise<void> {
  if (userId) {
    await persistCart(userId, cart, shipping);
  } else {
    await saveGuestCart(cart);
  }
}

async function persistCartSnapshot(userId: string | undefined, cart: CartMap): Promise<void> {
  await writeCartToStorage(userId, cart, ZERO_SHIPPING_RATES);

  setCartMemoryCache(userId, {
    cart,
    ...ZERO_SHIPPING_RATES,
  });
  notifyCartChanged();
}

/** Clears the entire cart locally and remotely (web thank-you parity). */
export async function clearCartForUser(userId?: string): Promise<void> {
  await persistCartSnapshot(userId, {});
}

/** Removes purchased cart lines after checkout and invalidates shipping on any remaining items. */
export async function removePurchasedItemsFromCart(
  userId: string | undefined,
  cart: CartMap,
  purchasedItemIds: string[],
): Promise<CartMap> {
  const nextCart = invalidateCartShipping(removePurchasedCartLines(cart, purchasedItemIds));
  await persistCartSnapshot(userId, nextCart);
  return nextCart;
}
