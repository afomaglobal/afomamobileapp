import type { CartLineItem } from '../../../services/types/cart';
import type { DeliveryProblemReason, OrderDelivery } from '../../../services/types/order';
import { getProductDisplayName, getProductImageUrl } from '../../products/utils/productDisplay';

/** "Did your order arrive?", from `order.deliveries` (same rules as the website's lib/deliveryCheck.js). */
export const DELIVERY_CLOSED_LABEL = 'Closed - No confirmation from buyer';

export const DELIVERY_PROBLEM_REASONS: { value: DeliveryProblemReason; label: string }[] = [
  { value: 'not_received', label: "It hasn't arrived" },
  { value: 'wrong_item', label: 'I got the wrong item' },
  { value: 'damaged', label: 'It is damaged or parts are missing' },
  { value: 'other', label: 'Something else' },
];

interface OrderWithDeliveries {
  status?: string;
  cart?: CartLineItem[];
  filteredCart?: CartLineItem[];
  deliveries?: OrderDelivery[];
}

export interface DeliveryItem extends OrderDelivery {
  name: string;
  image?: string;
  /** A courier AFOMA booked brings it. */
  booked: boolean;
}

/** Can the buyer still say something is wrong? Also after it closed, or when only the courier said it arrived. */
export const canReportProblem = ({ state, by }: OrderDelivery): boolean =>
  state === 'waiting' || state === 'closed' || (state === 'received' && by === 'courier');

type BookedLine = CartLineItem & { consignment?: unknown[]; shipmentId?: string; NGShipping?: unknown };
const isBooked = (line: BookedLine) => Boolean(line.consignment?.length || line.shipmentId || line.NGShipping);

const GONE = ['Cancelled', 'Canceled', 'Returned', 'Return'];
const ENDED = ['Cancelled', 'Rejected', 'Abandoned', 'Returned'];
const isGone = (line: CartLineItem) => GONE.includes(line.productData?.shippingStatus ?? '');

/** The shipped items that were not cancelled or returned. */
export function getDeliveryItems(order: OrderWithDeliveries): DeliveryItem[] {
  const cart = order.filteredCart ?? order.cart ?? [];
  // One cancelled item also marks the order: then the other items go on.
  if (ENDED.includes(order.status ?? '') && !cart.some(isGone)) {
    return [];
  }
  return (order.deliveries ?? []).flatMap((entry) => {
    const lines = cart.filter((line) => line.productData?._id === entry.productId && !isGone(line));
    const product = lines[0]?.productData;
    return product ? [{ ...entry, name: getProductDisplayName(product), image: getProductImageUrl(product), booked: lines.some(isBooked) }] : [];
  });
}

export const closedWithoutAnswer = ({ status, deliveries }: Pick<OrderWithDeliveries, 'status' | 'deliveries'>): boolean =>
  status === 'Delivered' && Boolean(deliveries?.some((entry) => entry.state === 'closed'));

export function formatDeliveryDay(date?: string): string {
  return date ? new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
}

/** What the buyer reads under an item. */
export function getBuyerDeliveryText(item: OrderDelivery): string {
  switch (item.state) {
    case 'waiting':
      return `Shipped on ${formatDeliveryDay(item.dispatchedAt)}`;
    case 'problem':
      return "You reported a problem. We're looking into it.";
    case 'closed':
      return "Closed, because we didn't hear from you.";
    default:
      return item.by === 'buyer' ? 'You confirmed you received it.' : 'Delivered.';
  }
}

/** What the seller and the admin read under an item. */
export function getShopDeliveryText(item: OrderDelivery & { booked?: boolean }): string {
  if (item.state === 'received') {
    if (item.by === 'buyer') return 'The buyer confirmed it.';
    return item.by === 'courier' ? 'The courier delivered it.' : 'AFOMA marked it as delivered.';
  }
  if (item.state === 'closed') {
    return `${DELIVERY_CLOSED_LABEL} (${formatDeliveryDay(item.endedAt)})`;
  }
  if (item.state === 'problem') {
    const reason = DELIVERY_PROBLEM_REASONS.find(({ value }) => value === item.problem?.reason)?.label ?? 'Something else';
    return `Problem reported: ${reason}${item.problem?.message ? ` - "${item.problem.message}"` : ''}`;
  }
  if (item.booked) {
    return `Shipped on ${formatDeliveryDay(item.dispatchedAt)}. It is delivered when the courier or the buyer says so.`;
  }
  if (item.askedAt) {
    return `We asked the buyer on ${formatDeliveryDay(item.askedAt)}. Without an answer it closes on ${formatDeliveryDay(item.closeAt)}.`;
  }
  return `Shipped on ${formatDeliveryDay(item.dispatchedAt)}. We ask the buyer to confirm it on ${formatDeliveryDay(item.askAt)}.`;
}
