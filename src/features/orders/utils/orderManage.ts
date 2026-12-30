import type { CartLineItem } from '../../../services/types/cart';
import {
  isBookedService,
  isParcel,
  itemState,
  orderProgress,
  type ItemStateKey,
  type OrderProgress,
  type PageOrder,
  type ParcelLine,
} from './orderProgress';

/** What a seller or an admin can do with an order. Same rules as the website (lib/orderPage.js). */

const NOTES: Record<ItemStateKey, string> = {
  pending: 'New order. Get the items ready.',
  processing: 'Get the items ready and hand them to the courier.',
  delayed: 'This order is delayed.',
  shipped: 'On its way to the buyer.',
  delivered: 'The buyer has the order.',
  confirmed: 'The booking is confirmed.',
  completed: 'The booking is done.',
  ready: 'The buyer can download the files. There is nothing to send.',
  cancelled: 'This order was cancelled.',
  returned: 'This order was returned.',
};
/** The admin follows what the shop does. */
const ADMIN_NOTES: typeof NOTES = {
  ...NOTES,
  pending: "New order. The shop hasn't started on it yet.",
  processing: 'The shop is getting the items ready.',
};

/** Only booked services: they have one status for the whole order. */
const isBooking = (order: PageOrder) => Boolean(order.cart?.length && order.cart.every(isBookedService));

/** The progress card in a seller's or admin's words. */
export function manageProgress(order: PageOrder, admin = false): OrderProgress {
  const progress = orderProgress(order);
  let note = (admin ? ADMIN_NOTES : NOTES)[progress.key];
  if (progress.key === 'pending' && isBooking(order)) {
    note = admin
      ? "New booking. The shop hasn't confirmed it yet."
      : "New booking. Confirm it so the buyer knows it's on.";
  }
  if (progress.part) note = progress.partArrived ? 'Part of the order has arrived.' : 'Part of the order is on its way.';
  if (progress.shopsSent) note += ` ${progress.shopsSent}`;
  if (progress.someGone) note += ' Some items were cancelled or returned.';
  return { ...progress, note };
}

export interface StatusChoice {
  /** What is saved. */
  value: string;
  label: string;
  hint: string;
  /** Set on the order, not on its items. */
  whole?: boolean;
  /** Hard to take back: ask first. */
  ask?: boolean;
  /** One per product, as the server changes every line of a product together. */
  products: Array<{ id: string; name: string }>;
}

const ITEM_CHOICES: Array<Omit<StatusChoice, 'products'> & { to: ItemStateKey; adminOnly?: boolean }> = [
  { value: 'Pending', label: 'Pending', hint: 'Not started yet', to: 'pending', adminOnly: true },
  { value: 'Processing', label: 'Processing', hint: "It's being prepared", to: 'processing' },
  { value: 'Dispatch', label: 'Shipped', hint: 'Handed to the courier', to: 'shipped' },
  { value: 'Delivered', label: 'Delivered', hint: 'The buyer has everything', to: 'delivered', adminOnly: true },
  { value: 'Returned', label: 'Returned', hint: 'The buyer sent it back', to: 'returned', ask: true, adminOnly: true },
  { value: 'Cancelled', label: 'Cancelled', hint: "It won't be sent", to: 'cancelled', ask: true },
];
/** Once it is sent or ended, only an admin can still change it. */
const SELLER_NEXT: Partial<Record<ItemStateKey, ItemStateKey[]>> = {
  pending: ['processing', 'shipped', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  delayed: ['processing', 'shipped', 'cancelled'],
};

function canGet(choice: (typeof ITEM_CHOICES)[number], line: CartLineItem, order: PageOrder, admin: boolean) {
  if (!isParcel(line)) return false;
  const { key } = itemState(line, order);
  if (choice.to === key) return false;
  return admin || (!choice.adminOnly && Boolean(SELLER_NEXT[key]?.includes(choice.to)));
}

const WHOLE_HINTS: Record<string, string> = {
  Pending: 'Not started',
  Confirmed: 'The buyer gets an email',
  Processing: 'Being prepared',
  Completed: 'It has taken place',
  Cancelled: "It won't go ahead",
};
const BOOKING_NEXT: Record<string, string[] | undefined> = {
  Pending: ['Confirmed', 'Cancelled'],
  Confirmed: ['Completed'],
};

/** Bookings, and for admins files, have one status for the whole order. */
function wholeChoices(order: PageOrder, admin: boolean): StatusChoice[] {
  const now = order.status?.trim() || 'Pending';
  let names: string[] = [];
  if (isBooking(order)) names = BOOKING_NEXT[now] ?? [];
  else if (admin && !(order.cart ?? []).some(isParcel)) names = ['Pending', 'Processing', 'Completed', 'Cancelled'];
  return names
    .filter((name) => name !== now)
    .map((name) => ({ value: name, label: name, hint: WHOLE_HINTS[name], whole: true, ask: name === 'Cancelled', products: [] }));
}

/** The statuses these items can get now. */
export function statusChoices(order: PageOrder, lines: CartLineItem[], admin = false): StatusChoice[] {
  const whole = wholeChoices(order, admin);
  if (whole.length) return whole;
  // Changing several together leaves cancelled and returned ones alone, unless nothing else is left.
  const live = liveLines(order, lines);
  const chosen = live.length ? live : lines;
  return ITEM_CHOICES.map((choice) => {
    const products = new Map<string, { id: string; name: string }>();
    for (const line of chosen) {
      const id = line.productData?._id;
      if (id && canGet(choice, line, order, admin)) {
        products.set(String(id), { id: String(id), name: line.productData?.productName ?? 'Item' });
      }
    }
    return { ...choice, products: [...products.values()] };
  }).filter((choice) => choice.products.length);
}

/** The one thing to do next, for the main button, or null. */
export function nextStep(order: PageOrder, admin = false): { value: string; label: string } | null {
  const lines = order.cart ?? [];
  if (isBooking(order)) {
    const values = wholeChoices(order, admin).map((choice) => choice.value);
    if (values.includes('Confirmed')) return { value: 'Confirmed', label: 'Confirm Booking' };
    return values.includes('Completed') ? { value: 'Completed', label: 'Mark as Completed' } : null;
  }
  const keys = lines.filter(isParcel).map((line) => itemState(line, order).key);
  if (keys.includes('pending')) return { value: 'Processing', label: 'Start Processing' };
  if (keys.some((key) => key === 'processing' || key === 'delayed')) {
    return { value: 'Dispatch', label: 'Mark as Shipped' };
  }
  return admin && keys.includes('shipped') ? { value: 'Delivered', label: 'Mark as Delivered' } : null;
}

/** What to say before something that is hard to take back. */
export function askText(choice: StatusChoice, count: number, admin = false) {
  const them = count === 1 ? 'this item' : count ? `these ${count} items` : 'this booking';
  const pay = admin ? "The seller won't be paid" : "You won't be paid";
  return choice.value === 'Returned'
    ? {
        title: 'Mark as Returned?',
        text: `Only do this when ${them} came back. The buyer isn't refunded automatically.`,
        yes: 'Yes, Mark as Returned',
      }
    : {
        title: 'Are You Sure?',
        text: `${pay} for ${them}. The buyer isn't refunded automatically, and a booked courier isn't cancelled.`,
        yes: count ? 'Yes, Cancel' : 'Yes, Cancel Booking',
      };
}

/** Items that still count: not cancelled or returned. */
export const liveLines = (order: PageOrder, lines: CartLineItem[] = order.cart ?? []) =>
  lines.filter((line) => itemState(line, order).step !== undefined);

export interface Shipment {
  /** file: the label came with the booking. afoma: AFOMA's own delivery. */
  kind: 'freightcom' | 'fez' | 'file' | 'afoma';
  line: ParcelLine;
  /** The items in this parcel. */
  lines: ParcelLine[];
  number: string;
  invoice: boolean;
  pickup: boolean;
  payId: string;
  paid: boolean;
}

/** How one shop's parcel was booked, or null. */
export function shipmentOf(lines: ParcelLine[]): Shipment | null {
  const line = lines.find((l) => l.shipmentId || l.consignment?.length || l.NGShipping);
  if (!line) return null;
  const parcel = line.consignment?.[0];
  const carrier = line.shippingService?.carrier_name;
  const kind = line.shipmentId ? 'freightcom' : parcel?.carrier === 'Fez Delivery' ? 'fez' : parcel ? 'file' : 'afoma';
  return {
    kind,
    line,
    lines: lines.filter((l) => (kind === 'afoma' ? l.NGShipping : l.shippingService?.carrier_name === carrier)),
    number: String(parcel?.tracking_number ?? ''),
    invoice: kind === 'file' && Boolean(parcel?.extra_label),
    pickup: kind === 'freightcom' || (kind === 'file' && ['DHL', 'Eshipper'].includes(carrier ?? '')),
    payId: parcel?.shipmentId ?? '',
    paid: Boolean(parcel?.paymentPaid),
  };
}
