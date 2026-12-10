import type { CartLineItem } from '../../../../services/types/cart';
import type { ProductVariation } from '../../../../services/types/product';
import { getEnteredPrice, toPositiveNumber } from '../../products/utils/listingPrice';
import type { SellerOrderDetail, SellerOrderSummary } from '../types/sellerOrder';
import { getSellerOrderLineItems } from './sellerOrderMappers';

/**
 * Sellers see their orders in their own listing currency (e.g. Naira), whatever currency the buyer
 * paid in: each item at the price the seller set, and shipping converted from CAD. Orders that
 * cannot be shown that way (no rate saved) stay in CAD.
 */

type SellerOrder = SellerOrderSummary | SellerOrderDetail;

function getSelectedVariation(line: CartLineItem): ProductVariation | undefined {
  const attributeName = line.selectedVariations?.[0]?.attributeName;
  const attributeValue = line.selectedVariations?.[0]?.attributeValue;
  if (!attributeName || !attributeValue) {
    return undefined;
  }
  return line.productData?.variations?.find(
    (variation) => (variation as Record<string, unknown>)[attributeName] === attributeValue,
  );
}

/** Pricing row of a line: the chosen variation for customizable products, else the product. */
function getPricedRow(line: CartLineItem) {
  return line.productData?.productType === 'Customizable'
    ? getSelectedVariation(line)
    : line.productData;
}

function lineCurrency(line: CartLineItem): string {
  return String(line.productData?.currency || 'cad').trim().toLowerCase();
}

/** Seller currency of an order: the listing currency of its first item. */
export function getSellerOrderCurrency(order: SellerOrder): string {
  const first = getSellerOrderLineItems(order)[0];
  return first ? lineCurrency(first) : 'cad';
}

/** Multiplier from CAD to `currency` for this order, or 0 when unknown. */
function cadToCurrencyRate(order: SellerOrder, line: CartLineItem | undefined, currency: string): number {
  if (currency === 'cad') {
    return 1;
  }
  // The buyer paid in the seller's currency: use the order's own rate, so amounts match the payment.
  const orderRate = toPositiveNumber(order.conversionRate);
  if (String(order.currency || '').trim().toLowerCase() === currency && orderRate && orderRate !== 1) {
    return orderRate;
  }
  const productRate = toPositiveNumber(line?.productData?.currencyRate);
  return productRate && productRate !== 1 ? 1 / productRate : 0;
}

function discountFactor(line: CartLineItem): number {
  const discount = toPositiveNumber(line.productData?.discountCode);
  return discount > 0 && discount < 100 ? 1 - discount / 100 : 1;
}

function quantity(line: CartLineItem): number {
  return toPositiveNumber(line.orderQuantiy) || 1;
}

/** Unit price before discount, in `currency`, or null when it cannot be worked out. */
function unitPrice(line: CartLineItem, order: SellerOrder, currency: string): number | null {
  const row = getPricedRow(line) ?? line.productData;
  const cad = toPositiveNumber(row?.price) || toPositiveNumber(line.basePrice);

  if (currency === 'cad') {
    return cad || null;
  }
  if (lineCurrency(line) === currency) {
    const { amount } = getEnteredPrice(row, line.productData?.currencyRate);
    if (amount) {
      return amount;
    }
  }
  const rate = cadToCurrencyRate(order, line, currency);
  return cad && rate ? cad * rate : null;
}

function sellerShippingCad(order: SellerOrder): number {
  const seen = new Set<string>();
  return getSellerOrderLineItems(order).reduce((total, line) => {
    const sellerId = line.productData?.seller?._id ?? line.productData?.seller?.id;
    const key = sellerId != null ? String(sellerId) : 'seller';
    if (seen.has(key)) {
      return total;
    }
    seen.add(key);
    // -1 marks free shipping.
    return total + Math.max(0, toPositiveNumber(line.shippingRate));
  }, 0);
}

/** Currency the seller's order amounts are shown in. */
export function getSellerOrderDisplayCurrency(order: SellerOrder): string {
  const currency = getSellerOrderCurrency(order);
  if (currency === 'cad') {
    return 'cad';
  }
  const lines = getSellerOrderLineItems(order);
  const allPriced = lines.every((line) => unitPrice(line, order, currency) != null);
  const shippingOk = !sellerShippingCad(order) || cadToCurrencyRate(order, lines[0], currency) > 0;
  return allPriced && shippingOk ? currency : 'cad';
}

const round = (value: number) => Math.round(value * 100) / 100;

export function calculateSellerOrderLineUnitPrice(line: CartLineItem, order: SellerOrder): number {
  return round(unitPrice(line, order, getSellerOrderDisplayCurrency(order)) ?? 0);
}

/** What the buyer pays for this line before shipping: unit price × quantity, less the discount. */
export function calculateSellerOrderLineTotal(line: CartLineItem, order: SellerOrder): number {
  const unit = unitPrice(line, order, getSellerOrderDisplayCurrency(order)) ?? 0;
  return round(unit * quantity(line) * discountFactor(line));
}

export function calculateSellerOrderItemsSubTotal(order: SellerOrder): number {
  return round(
    getSellerOrderLineItems(order).reduce(
      (sum, line) => sum + calculateSellerOrderLineTotal(line, order),
      0,
    )
  );
}

export function calculateSellerOrderShippingTotal(order: SellerOrder): number {
  const currency = getSellerOrderDisplayCurrency(order);
  const rate = cadToCurrencyRate(order, getSellerOrderLineItems(order)[0], currency);
  const shipping = sellerShippingCad(order) * rate;
  return currency === 'ngn' ? Math.round(shipping) : round(shipping);
}

export function calculateSellerOrderGrandTotal(order: SellerOrder): number {
  return round(
    calculateSellerOrderItemsSubTotal(order) + calculateSellerOrderShippingTotal(order)
  );
}

/** e.g. "₦35,000", "₦7,500.50", "CAD 31.50". */
export function formatSellerOrderMoney(order: SellerOrder, amount: number): string {
  const currency = getSellerOrderDisplayCurrency(order);
  if (currency === 'cad') {
    return `CAD ${amount.toFixed(2)}`;
  }
  const whole = Number.isInteger(Math.round(amount * 100) / 100);
  const text = amount.toLocaleString('en-US', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return currency === 'ngn' ? `₦${text}` : `${currency.toUpperCase()} ${text}`;
}

export function formatSellerOrderTotal(order: SellerOrder): string {
  return formatSellerOrderMoney(order, calculateSellerOrderGrandTotal(order));
}
