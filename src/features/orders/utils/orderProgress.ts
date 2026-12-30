import type { ListCardTone } from '../../../components/list/ListCard';
import type { CartLineItem } from '../../../services/types/cart';
import type { OrderDetail, OrderUserInfo } from '../../../services/types/order';
import type { ProductSellerRef } from '../../../services/types/product';

/**
 * An order as its buyer sees it: how far each item is, what is on the way and what can still be done.
 * Same rules and words as the website (lib/buyerOrder.js).
 */

/** What the buyer paid for one shop's delivery. */
export interface ShopShipping {
  sellerId: string;
  carrier: string;
  /** In the order's currency. */
  amount: number;
  currency: string;
  cad: number;
  /** The shop delivers itself, and gets the money with its payout. */
  inPayout?: boolean;
  /** In the shop's own currency, or CAD without a rate to it. */
  local: { amount: number; currency: string };
}

/** What the order screens read of an order. */
export type PageOrder = OrderDetail & {
  /** Seller only: something in another shop's part of the order has moved. */
  otherShopsMoved?: boolean;
  /** Admins: every shop's. Sellers: their own. */
  shopShipping?: ShopShipping[];
  customerPaymentChannel?: string;
};

export type ItemStateKey =
  | 'pending'
  | 'processing'
  | 'delayed'
  | 'shipped'
  | 'delivered'
  | 'confirmed'
  | 'completed'
  | 'ready'
  | 'cancelled'
  | 'returned';

/** step: how far along. No step: it is no longer coming. */
const STATES: Record<ItemStateKey, { label: string; tone: ListCardTone; step?: number }> = {
  pending: { label: 'Pending', tone: 'warning', step: 0 },
  processing: { label: 'Processing', tone: 'warning', step: 1 },
  delayed: { label: 'Delayed', tone: 'danger', step: 1 },
  shipped: { label: 'Shipped', tone: 'warning', step: 2 },
  delivered: { label: 'Delivered', tone: 'success', step: 3 },
  // Services: nothing is sent.
  confirmed: { label: 'Confirmed', tone: 'success', step: 1 },
  completed: { label: 'Completed', tone: 'success', step: 2 },
  ready: { label: 'Ready to Download', tone: 'success', step: 3 },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  returned: { label: 'Returned', tone: 'neutral' },
};

// Sellers, admins and the courier tracking save different words for the same thing.
const WORDS: Record<string, ItemStateKey | undefined> = {
  Processing: 'processing',
  OnHold: 'processing',
  Delayed: 'delayed',
  Shipped: 'shipped',
  Dispatched: 'shipped',
  Dispatch: 'shipped',
  OutforDelivery: 'shipped',
  Delivered: 'delivered',
  Completed: 'delivered',
  Cancelled: 'cancelled',
  Canceled: 'cancelled',
  'Cancel order': 'cancelled',
  Rejected: 'cancelled',
  Abandoned: 'cancelled',
  Returned: 'returned',
  Return: 'returned',
};
const SERVICE_WORDS: typeof WORDS = {
  ...WORDS,
  Processing: 'confirmed',
  Confirmed: 'confirmed',
  Shipped: 'confirmed',
  Delivered: 'completed',
  Completed: 'completed',
};

const wordOf = (status?: string) => WORDS[status ?? ''];
const ownWord = (line: CartLineItem) => wordOf(line.productData?.shippingStatus);
const isDownload = (line: CartLineItem) => line.productData?.productType === 'Downloadable';
export const isBookedService = (line: CartLineItem) =>
  line.productData?.productType === 'Service' || Boolean(line.bookingDetails?.bookingRef);
/** Something that is sent to the buyer. */
export const isParcel = (line: CartLineItem) => !isDownload(line) && !isBookedService(line);

function stateKey(line: CartLineItem, order: PageOrder): ItemStateKey {
  const own = ownWord(line);
  if (own === 'cancelled' || own === 'returned') return own;
  const whole = wordOf(order.status);
  const wholeGone = whole === 'cancelled' || whole === 'returned';
  // Also when it came from another shop, whose items a seller doesn't get to see.
  const others = (order.cart ?? []).some(ownWord) || Boolean(order.otherShopsMoved);
  // One cancelled or returned item marks the whole order; the other items go on.
  if (wholeGone && !others) return whole;
  if (isDownload(line)) return 'ready';
  if (isBookedService(line)) return (!wholeGone && SERVICE_WORDS[order.status ?? '']) || 'pending';
  if (whole === 'delivered') return 'delivered';
  // Without a word of its own, the order's counts, unless that one came from another item.
  return own ?? (others ? undefined : whole) ?? 'pending';
}

export function itemState(line: CartLineItem, order: PageOrder) {
  const key = stateKey(line, order);
  return { key, ...STATES[key] };
}

const dayOf = (value?: string) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : '';
};

const NOTES: Record<ItemStateKey, string> = {
  pending: "We've passed your order to the shop.",
  processing: 'The shop is getting your order ready.',
  delayed: 'Your order is delayed.',
  shipped: 'Your order is on its way.',
  delivered: 'Your order has arrived.',
  confirmed: 'Your booking is confirmed.',
  completed: 'Your booking is done.',
  ready: 'Your files are ready. You can download them any time.',
  cancelled: 'This order was cancelled.',
  returned: 'This order was returned.',
};

export const PARTLY_SHIPPED = 'Partly Shipped';
/** Items still coming, of those that are sent to the buyer: how far each is. */
const parcelSteps = (order: PageOrder, lines = order.cart ?? []) =>
  lines
    .filter(isParcel)
    .map((line) => itemState(line, order).step)
    .filter((step): step is number => step !== undefined);

/** Some items are on their way or arrived, others still have to be sent. */
export function partlyShipped(order: PageOrder): boolean {
  const steps = parcelSteps(order);
  return steps.some((step) => step >= 2) && steps.some((step) => step < 2);
}

/** "1 of 3 shops has sent its items.", or "" when that says nothing. */
function shopsSentText(order: PageOrder): string {
  const shops = shopsOf(order)
    .map((shop) => parcelSteps(order, shop.lines))
    .filter((steps) => steps.length);
  const sent = shops.filter((steps) => steps.every((step) => step >= 2)).length;
  if (shops.length < 2 || !sent) return '';
  return `${sent} of ${shops.length} shops ${sent === 1 ? 'has sent its' : 'have sent their'} items.`;
}

export interface OrderProgress {
  title: string;
  note: string;
  steps: Array<{ label: string; date: string; done: boolean }> | null;
  /** Why, for other words. */
  key: ItemStateKey;
  /** Only some items got that far. */
  part?: boolean;
  partArrived?: boolean;
  /** How many shops sent their items, when some still have to. */
  shopsSent?: string;
  /** Some items were cancelled or returned. */
  someGone?: boolean;
}

export function orderProgress(order: PageOrder): OrderProgress {
  const all = order.cart ?? [];
  const parcels = all.filter(isParcel);
  const services = all.filter(isBookedService);
  const lines = parcels.length ? parcels : services.length ? services : all;
  const states = lines.map((line) => itemState(line, order));
  const live = states.filter((state) => state.step !== undefined);
  if (!live.length) {
    const key = states[0]?.key ?? 'pending';
    return { key, title: STATES[key].label, note: NOTES[key], steps: null };
  }
  const reached = live.map((state) => state.step ?? 0);
  const least = Math.min(...reached);
  const most = Math.max(...reached);
  const part = least !== most;
  // Shipped only once every shop has sent its items, delivered only once everything arrived.
  const partly = partlyShipped(order);
  const step = partly ? 1 : parcels.length && part ? Math.min(most, 2) : most;
  const key = partly ? 'processing' : live.find((state) => state.step === step)?.key ?? 'shipped';
  let note = NOTES[key];
  if (key === 'pending' && services.length === all.length) note = "We've passed your booking to the provider.";
  if (part && most === 3) note = 'Part of your order has arrived.';
  else if (part && most === 2) note = 'Part of your order is on its way.';
  const shopsSent = partly ? shopsSentText(order) : '';
  if (shopsSent) note += ` ${shopsSent}`;
  if (live.length < states.length) note += ' Some items were cancelled or returned.';

  const names = parcels.length
    ? ['Ordered', 'Processing', 'Shipped', 'Delivered']
    : services.length
      ? ['Booked', 'Confirmed', 'Completed']
      : null;
  const sent = parcels
    .map((line) => (line.productData as { shippingStatusDate?: string } | undefined)?.shippingStatusDate)
    .filter(Boolean)
    .sort()[0];
  const dateOf = (label: string, i: number) =>
    i > step ? '' : i === 0 ? dayOf(order.createdAt) : label === 'Shipped' ? dayOf(sent) : '';
  return {
    key,
    part: part && most > 1,
    partArrived: part && most === 3,
    shopsSent,
    someGone: live.length < states.length,
    title: partly ? PARTLY_SHIPPED : STATES[key].label,
    note,
    steps: names && names.map((label, i) => ({ label, done: i <= step, date: dateOf(label, i) })),
  };
}

export interface OrderShop {
  id: string;
  seller?: ProductSellerRef;
  lines: CartLineItem[];
}

/** The items by shop, in the order they were bought. */
export function shopsOf(order: PageOrder): OrderShop[] {
  const shops = new Map<string, OrderShop>();
  for (const line of order.cart ?? []) {
    const seller = line.productData?.seller;
    const id = String(seller?._id ?? seller?.id ?? '');
    const shop = shops.get(id) ?? { id, seller, lines: [] };
    shop.lines.push(line);
    shops.set(id, shop);
  }
  return [...shops.values()];
}

/** The shop's name, or the seller's own when the shop hasn't been named yet. */
export const shopNameOf = (seller?: ProductSellerRef) =>
  seller?.storeTitle?.trim() || [seller?.firstName, seller?.lastName].filter(Boolean).join(' ').trim();

export type ParcelLine = CartLineItem & {
  shipmentId?: string;
  NGShipping?: boolean;
  consignment?: Array<{
    carrier?: string;
    label?: string;
    extra_label?: string;
    tracking_number?: string | number;
    shipmentId?: string;
    paymentPaid?: boolean;
  }>;
};

/** How a shop's items travel: the courier, and tracking numbers when it gave them. */
export function deliveryOf(lines: ParcelLine[]): { carrier: string; numbers: string[] } {
  const parcels = lines.filter(isParcel);
  const numbers = parcels.map((line) => line.consignment?.[0]?.tracking_number).filter(Boolean).map(String);
  return {
    carrier: parcels.map((line) => line.shippingService?.carrier_name).find(Boolean) ?? '',
    numbers: [...new Set(numbers)],
  };
}

/** Can the buyer still cancel? Same rule as the server. reason: '' when there is nothing to explain. */
export function cancelRule(order: PageOrder): { allowed: boolean; reason: string } {
  const words = [wordOf(order.status), ...(order.cart ?? []).map(ownWord)];
  if (words.includes('cancelled')) return { allowed: false, reason: '' };
  if (words.some((word) => word === 'shipped' || word === 'delivered' || word === 'returned')) {
    const done = wordOf(order.status) === 'delivered';
    return {
      allowed: false,
      reason: done ? '' : "This order, or a part of it, has been sent, so it can't be cancelled.",
    };
  }
  return { allowed: true, reason: '' };
}

const PAID: Record<string, string> = {
  stripe: 'Paid by card',
  paypal: 'Paid with PayPal',
  korapay: 'Paid with Korapay',
};
/** How it was paid, in a few words. `own`: the reader is the buyer. */
export function paymentText(order: PageOrder, own = true): string {
  if (order.paymentStatus === 'PaymentDone') return PAID[order.paymentMethod ?? ''] ?? 'Paid';
  return [order.customerPaymentChannel, order.paymentMethod].includes('pay_at_venue')
    ? `${own ? 'You pay' : 'Pays'} at the venue`
    : 'Not paid yet';
}

const join = (parts: Array<string | undefined>, by: string) =>
  parts.map((part) => String(part ?? '').trim()).filter(Boolean).join(by);
export const buyerName = (info: OrderUserInfo = {}) =>
  join([info.firstName ?? info.fname, info.lastName ?? info.lname], ' ');
/** Where it goes, line by line. */
export const addressLines = (info: OrderUserInfo = {}) =>
  [info.streetAddress?.trim(), join([info.city, info.state, info.ZipCode ?? info.zipcode], ', '), info.country?.trim()].filter(
    (line): line is string => Boolean(line),
  );
