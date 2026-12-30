import type { CartLineItem } from '../../../services/types/cart';
import type { OrderDetail } from '../../../services/types/order';
import { formatCodeMoney } from '../../../utils/currencyFormat';
import {
  calculateOrderItemLineTotal,
  calculateOrderItemUnitPrice,
  calculateOrderGrandTotal,
  calculateOrderServiceFees,
  calculateOrderShippingTotal,
} from '../../orders/utils/orderPricing';
import { shopNameOf, shopsOf, type PageOrder } from '../../orders/utils/orderProgress';
import type { SellerOrderDetail } from '../../seller/orders/types/sellerOrder';
import {
  calculateSellerOrderLineTotal,
  getSellerOrderDisplayCurrency,
} from '../../seller/orders/utils/sellerOrderPricing';

/**
 * Money on the admin order and commission screens: the seller's own price next to CAD.
 * Same rules as web (lib/adminOrderMoney.js).
 */

const cents = (n: unknown) => Math.round((Number(n) || 0) * 100);
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
/** Converted amounts: whole naira, cents elsewhere. */
const WHOLE_UNIT_CURRENCIES = new Set(['NGN', 'UGX', 'RWF', 'XOF', 'XAF', 'JPY', 'KRW']);
const roundFor = (n: number, currency: string) =>
  WHOLE_UNIT_CURRENCIES.has(currency) ? Math.round(n) : round2(n);
const code = (c: unknown) => String(c || 'CAD').trim().toUpperCase();
const quantityOf = (line: CartLineItem) => Math.max(1, Number(line.orderQuantiy) || 1);

/**
 * An order line in CAD: { unit, total }. When the buyer paid in another currency, CAD is only a
 * conversion, so the total is the rounded unit × quantity (a coupon still shows its real total).
 * When the buyer paid in CAD, it is exactly what was charged.
 */
export function adminOrderLineCad(line: CartLineItem, order: OrderDetail) {
  const unit = cents(calculateOrderItemUnitPrice(line, order, false));
  let total = cents(calculateOrderItemLineTotal(line, order, false));
  const qty = quantityOf(line);
  if (code(order.currency) !== 'CAD' && Math.abs(unit * qty - total) <= qty) {
    total = unit * qty;
  }
  return { unit: unit / 100, total: total / 100 };
}

/** CAD summary of an order. Every row is in cents, so the rows always add up to the total. */
export function adminOrderCadTotals(order: OrderDetail) {
  const items = (order.cart ?? []).reduce(
    (sum, line) => sum + cents(adminOrderLineCad(line, order).total),
    0,
  );
  const fees = cents(calculateOrderServiceFees(order, false));
  const shipping = cents(calculateOrderShippingTotal(order, false));
  return {
    items: items / 100,
    fees: fees / 100,
    shipping: shipping / 100,
    total: (items + fees + shipping) / 100,
  };
}

interface LinePricing {
  unitAmount?: number;
  lineAmount?: number;
  netAmount?: number;
}

/** An order line in the seller's currency: unit before any coupon, total after; null when they list in CAD. */
export function adminOrderLineSeller(line: CartLineItem, order: OrderDetail) {
  // One line at a time: an order can hold sellers with different currencies.
  const single = { ...order, cart: [line] } as unknown as SellerOrderDetail;
  const currency = code(getSellerOrderDisplayCurrency(single));
  if (currency === 'CAD') {
    return null;
  }
  const full = calculateSellerOrderLineTotal(line, single);
  let total = full;
  let unit = full / quantityOf(line);
  const { pricing } = line as CartLineItem & { pricing?: LinePricing };
  const priced = order as OrderDetail & { pricingVersion?: number; orderCurrency?: string };
  if (Number(priced.pricingVersion) === 2 && pricing?.netAmount != null) {
    const net = Number(pricing.netAmount);
    const lineAmount = Number(pricing.lineAmount);
    if (code(priced.orderCurrency) === currency) {
      total = net;
      unit = Number(pricing.unitAmount) || unit;
    } else if (lineAmount > 0) {
      total *= net / lineAmount;
    }
  }
  return total > 0 ? { unit: roundFor(unit, currency), total: roundFor(total, currency), currency } : null;
}

/**
 * Items of the order in the sellers' currencies, e.g. "NGN 70,000". "" when an item has no such
 * price (its seller lists in CAD): the rest alone would look like the price of the whole order.
 */
export function adminOrderSellerItemsText(order: OrderDetail): string {
  const byCurrency: Record<string, number> = {};
  for (const line of order.cart ?? []) {
    const local = adminOrderLineSeller(line, order);
    if (!local) {
      return '';
    }
    byCurrency[local.currency] = (byCurrency[local.currency] ?? 0) + local.total;
  }
  return Object.entries(byCurrency)
    .map(([currency, amount]) => formatCodeMoney(amount, currency))
    .join(' + ');
}

/**
 * What the buyer paid, split by shop, in the buyer's currency. `shipping` is null when the shop sends
 * nothing. `listed` is the shop's own price as text, or "" when it is what the buyer paid. null for
 * one shop, or when the parts don't make the total.
 */
export function adminOrderSplit(order: PageOrder) {
  const shops = shopsOf(order).map(({ id, seller, lines }) => {
    const items = lines.reduce((sum, line) => sum + calculateOrderItemLineTotal(line, order), 0);
    const sent = order.shopShipping?.find((shop) => shop.sellerId === id);
    const shipping = sent ? Math.max(0, Number(sent.amount) || 0) : null;
    const listed = adminOrderSellerItemsText({ ...order, cart: lines });
    return {
      id,
      name: shopNameOf(seller) || 'Shop',
      listed: listed === formatCodeMoney(items, code(order.currency)) ? '' : listed,
      items,
      shipping,
      total: items + (shipping ?? 0),
    };
  });
  if (shops.length < 2) {
    return null;
  }
  const fee = calculateOrderServiceFees(order);
  const total = calculateOrderGrandTotal(order);
  const parts = shops.reduce((sum, shop) => sum + shop.total, fee);
  // Older orders are converted from CAD, so a rounding step is fine.
  return Math.abs(parts - total) <= 0.05 + total * 0.001 ? { shops, fee } : null;
}

export type OrderSplit = NonNullable<ReturnType<typeof adminOrderSplit>>;

/** Amounts of one table without their currency: cents on all of them or on none, so they line up. */
export function moneyFigures(amounts: number[]) {
  const digits = amounts.some((amount) => cents(amount) % 100) ? 2 : 0;
  return (amount: number) =>
    (cents(amount) / 100).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

interface PayoutStateRecord {
  payoutStatus?: string;
  isPayout?: boolean;
}

/**
 * Payout status of one payee on one order. Their items are paid together, so it is pending while
 * anything is left. Same rules as the server (utils/payoutGroup.js) and web.
 */
export function payoutState(records: PayoutStateRecord[]): { status: string; isPayout: boolean } {
  const open = (r: PayoutStateRecord) => (r.payoutStatus || 'Pending') === 'Pending' && !r.isPayout;
  const has = (status: string) => records.some((r) => r.payoutStatus === status);
  if (!records.length || records.some(open)) {
    return { status: 'Pending', isPayout: false };
  }
  if (has('InProcess') || has('Pending')) {
    return { status: 'InProcess', isPayout: true };
  }
  return has('Paid') ? { status: 'Paid', isPayout: true } : { status: 'Canceled', isPayout: false };
}

/** Money fields of a seller commission record. */
export interface CommissionMoneyRecord {
  orderId?: { [key: string]: unknown } | string;
  commissionAmount?: number | string;
  payoutAmount?: number | string;
  payoutAmountLocal?: number | null;
  payoutCurrency?: string;
  orderCurrency?: string;
  payoutAmountOrder?: number;
  commissionAmountOrder?: number;
}

export interface CommissionLocalAmounts {
  currency: string;
  payout: number;
  commission: number | null;
}

/**
 * One seller commission record in the seller's currency. `payout` is the exact amount saved at the
 * sale; `commission` is what AFOMA keeps, after any affiliate or referral pay.
 */
export function commissionLocal(record: CommissionMoneyRecord): CommissionLocalAmounts | null {
  const currency = code(record.payoutCurrency);
  const payout = Number(record.payoutAmountLocal);
  if (record.payoutAmountLocal == null || !Number.isFinite(payout) || currency === 'CAD') {
    return null;
  }

  const commissionCad = Number(record.commissionAmount) || 0;
  const order = record.orderId && typeof record.orderId === 'object' ? record.orderId : undefined;
  const orderRate = Number(order?.rateCadToOrder);
  const commissionOrder = Number(record.commissionAmountOrder);
  const payoutOrder = Number(record.payoutAmountOrder);
  // Order currency -> seller's currency.
  const factor =
    code(record.orderCurrency) === currency
      ? 1
      : payoutOrder > 0 && payout > 0
        ? payout / payoutOrder
        : null;

  if (record.orderCurrency && factor && orderRate > 0 && Number.isFinite(commissionOrder)) {
    const fullCad = commissionOrder / orderRate;
    // Affiliate or referral pay came out of the commission: keep the share AFOMA has left.
    const partnerPaid = fullCad - commissionCad > 0.01;
    return {
      currency,
      payout,
      commission: roundFor(
        commissionOrder * factor * (partnerPaid ? commissionCad / fullCad : 1),
        currency,
      ),
    };
  }

  const payoutCad = Number(record.payoutAmount);
  return {
    currency,
    payout,
    commission: payoutCad > 0 ? roundFor((commissionCad * payout) / payoutCad, currency) : null,
  };
}

/**
 * What an affiliate or referrer gets, in their currency: `payoutAmountLocal` on their records is their own pay.
 * AFOMA's commission isn't saved exactly there, so it stays in CAD.
 */
export function sumPartnerLocal(records: CommissionMoneyRecord[]): CommissionLocalAmounts | null {
  const sum = sumCommissionLocal(records);
  return sum && { ...sum, commission: null };
}

/** Sum of a seller's commission records on one order; null when any has no local amount. */
export function sumCommissionLocal(records: CommissionMoneyRecord[]): CommissionLocalAmounts | null {
  const rows = records.map(commissionLocal);
  const first = rows[0];
  if (!first) {
    return null;
  }
  const result: CommissionLocalAmounts = { currency: first.currency, payout: 0, commission: 0 };
  for (const row of rows) {
    if (!row || row.currency !== first.currency) {
      return null;
    }
    result.payout = round2(result.payout + row.payout);
    result.commission =
      result.commission == null || row.commission == null
        ? null
        : round2(result.commission + row.commission);
  }
  return result;
}
