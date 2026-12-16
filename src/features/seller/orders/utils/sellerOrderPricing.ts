import type { CartLineItem } from '../../../../services/types/cart';
import type { ProductVariation } from '../../../../services/types/product';
import { formatLocalMoney } from '../../../../utils/currencyFormat';
import { getEnteredPrice, toPositiveNumber } from '../../products/utils/listingPrice';
import type { SellerOrderDetail, SellerOrderSummary } from '../types/sellerOrder';
import { getSellerOrderLineItems } from './sellerOrderMappers';
import { findCartVariation } from '../../../products/utils/productVariations';

/**
 * Sellers see their orders in their own listing currency, whatever currency the buyer
 * paid in: each item at the price the seller set, services as they were charged (hours, add-ons
 * and early bird seats), and shipping converted from CAD. Orders that
 * cannot be shown that way (no rate saved) stay in CAD.
 */

type SellerOrder = SellerOrderSummary | SellerOrderDetail;

function getSelectedVariation(line: CartLineItem): ProductVariation | undefined {
  return line.productData
    ? findCartVariation(line.productData, line.selectedVariations ?? []) ?? undefined
    : undefined;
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

/** What checkout saved on a service line (web lib/sellerOrderCurrency.js). */
interface ServiceLinePricing {
  hours?: number;
  addOns?: { items?: Array<{ sellerAmount?: number }> };
  earlyBird?: { seats?: number; factor: number };
}

/**
 * A service line as checkout charged it, before any coupon. `price` is the listing price less the
 * service's discount; add-ons stay at full price, also on early bird seats.
 */
function serviceLineTotal(pricing: ServiceLinePricing, price: number, qty: number): number {
  const addOns = (pricing.addOns?.items ?? []).reduce(
    (sum, a) => sum + toPositiveNumber(a.sellerAmount),
    0,
  );
  const early = pricing.earlyBird;
  const earlySeats = early ? Math.min(qty, toPositiveNumber(early.seats)) : 0;
  const full = price * (toPositiveNumber(pricing.hours) || 1) + addOns;
  return (
    full * (qty - earlySeats) + (early ? (price * early.factor + addOns) * earlySeats : 0)
  );
}

/** The line before shipping, in `currency`, not rounded. */
function lineTotal(line: CartLineItem, order: SellerOrder, currency: string): number {
  const price = (unitPrice(line, order, currency) ?? 0) * discountFactor(line);
  const { pricing } = line as CartLineItem & { pricing?: ServiceLinePricing };
  // Add-on amounts are in the listing's currency, so they only fit when the line is shown in it.
  return pricing && line.productData?.productType === 'Service' && lineCurrency(line) === currency
    ? serviceLineTotal(pricing, price, quantity(line))
    : price * quantity(line);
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
  const currency = getSellerOrderDisplayCurrency(order);
  const { pricing } = line as CartLineItem & { pricing?: ServiceLinePricing };
  // Services: the average per seat or booking, so unit × quantity stays the total.
  return round(
    pricing && line.productData?.productType === 'Service'
      ? lineTotal(line, order, currency) / quantity(line)
      : unitPrice(line, order, currency) ?? 0,
  );
}

/** What the buyer pays for this line before shipping: unit price × quantity, less the discount. */
export function calculateSellerOrderLineTotal(line: CartLineItem, order: SellerOrder): number {
  return round(lineTotal(line, order, getSellerOrderDisplayCurrency(order)));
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
  return currency === 'cad' ? round(shipping) : Math.round(shipping);
}

export function calculateSellerOrderGrandTotal(order: SellerOrder): number {
  return round(
    calculateSellerOrderItemsSubTotal(order) + calculateSellerOrderShippingTotal(order)
  );
}

/** e.g. "₦35,000", "GH₵250.50", "CAD 31.50". */
export function formatSellerOrderMoney(order: SellerOrder, amount: number): string {
  return formatLocalMoney(amount, getSellerOrderDisplayCurrency(order));
}

export function formatSellerOrderTotal(order: SellerOrder): string {
  return formatSellerOrderMoney(order, calculateSellerOrderGrandTotal(order));
}
