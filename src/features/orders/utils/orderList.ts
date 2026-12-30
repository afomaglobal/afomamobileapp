import type { ListCardTone } from '../../../components/list/ListCard';
import type { CartLineItem } from '../../../services/types/cart';
import type { OrderDelivery, OrderUserInfo } from '../../../services/types/order';
import { placedText } from '../../dashboard/dashboardFigures';
import { getProductDisplayName, getProductImageUrl } from '../../products/utils/productDisplay';
import { DELIVERY_CLOSED_LABEL, closedWithoutAnswer } from './deliveryCheck';
import { PARTLY_SHIPPED, partlyShipped } from './orderProgress';
import { formatOrderStatus } from './orderStatus';

/**
 * Order lists of admins and sellers. Same filters and words as the website (lib/orderList.js);
 * the server groups and counts them (utils/orderGroups.js in the backend).
 */
export type OrderGroup = 'pending' | 'processing' | 'shipped' | 'delivered' | 'closed';
export type OrderFilter = 'all' | OrderGroup;
export type OrderCounts = Partial<Record<OrderFilter | 'appointments', number>>;

/** What the lists read of an order. */
export interface ListedOrder {
  status?: string;
  /** Where the order is; for a seller, their own items. In older orders one cancelled item marks the whole order. */
  stage?: OrderGroup | null;
  userInfo?: OrderUserInfo;
  cart?: CartLineItem[];
  deliveries?: OrderDelivery[];
}

const GROUPS: Array<{ value: OrderGroup; label: string; tone: ListCardTone; alert?: boolean; need?: string; statuses: string[] }> = [
  { value: 'pending', label: 'Pending', tone: 'warning', alert: true, need: 'pending', statuses: ['Pending', 'Confirmed'] },
  { value: 'processing', label: 'Processing', tone: 'warning', statuses: ['Processing', 'OnHold'] },
  { value: 'shipped', label: 'Shipped', tone: 'warning', statuses: ['Shipped', 'Dispatched', 'Dispatch', 'OutforDelivery'] },
  { value: 'delivered', label: 'Delivered', tone: 'success', statuses: ['Delivered', 'Completed'] },
  {
    value: 'closed',
    label: 'Cancelled or Returned',
    tone: 'danger',
    statuses: ['Cancelled', 'Cancel order', 'Rejected', 'Abandoned', 'Returned'],
  },
];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const QUIET = ['Abandoned', 'Returned'];

export const orderFilters = (counts?: OrderCounts): Array<{ value: OrderFilter; label: string; count?: number; alert?: boolean; need?: string }> => [
  { value: 'all', label: 'All', count: counts?.all },
  ...GROUPS.map(({ value, label, alert, need }) => ({ value, label, alert, need, count: counts?.[value] })),
];

/** When only some items were sent, it says so. */
export function orderStatus({ status = '', stage, deliveries, cart }: ListedOrder): { label: string; tone: ListCardTone } {
  const group = GROUPS.find((g) => (stage ? g.value === stage : g.statuses.includes(status)));
  if (!group) {
    return { label: formatOrderStatus(status), tone: 'neutral' };
  }
  if (!['delivered', 'closed'].includes(group.value) && partlyShipped({ status, cart })) {
    return { label: PARTLY_SHIPPED, tone: group.tone };
  }
  if (!group.statuses.includes(status)) {
    return { label: group.value === 'closed' ? 'Cancelled' : group.label, tone: group.tone };
  }
  if (closedWithoutAnswer({ status, deliveries })) {
    return { label: DELIVERY_CLOSED_LABEL, tone: group.tone };
  }
  return { label: formatOrderStatus(status), tone: QUIET.includes(status) ? 'neutral' : group.tone };
}

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;

/** What was bought ("Woven basket +1 more"), and how much of it. */
export function orderItems({ cart = [] }: ListedOrder): { name: string; lines: string[] } {
  const lines = cart.filter((line) => line?.productData);
  const [first] = lines;
  if (!first?.productData) {
    return { name: '—', lines: [] };
  }
  const units = lines.reduce((sum, line) => sum + (Number(line.orderQuantiy) || 1), 0);
  const cancelled = lines.filter((line) =>
    ['Cancelled', 'Canceled'].includes(String(line.productData?.shippingStatus)),
  ).length;
  return {
    name: `${getProductDisplayName(first.productData)}${lines.length > 1 ? ` +${lines.length - 1} more` : ''}`,
    lines: [plural(units, 'item'), ...(cancelled && cancelled < lines.length ? [`${cancelled} cancelled`] : [])],
  };
}

/** The first photo there is, or null for a placeholder. */
export const orderImage = ({ cart = [] }: ListedOrder): string | null =>
  cart.map((line) => (line?.productData ? getProductImageUrl(line.productData) : undefined)).find(Boolean) ?? null;

/** The shop, and how many more: an order can hold several shops' products. */
export function orderShops({ cart = [] }: ListedOrder): string {
  const names = cart.map(({ productData }) => {
    const seller = productData?.seller;
    return seller?.storeTitle?.trim() || [seller?.firstName, seller?.lastName].filter(Boolean).join(' ').trim();
  });
  const [first, ...others] = [...new Set(names)].filter(Boolean);
  return first ? `${first}${others.length ? ` +${plural(others.length, 'more shop')}` : ''}` : '';
}

/** The heading an order goes under, "Today" or "20 December", and its time there. */
export function orderDay(createdAt?: string | Date, now = new Date()): { day: string; time: string } {
  const [day, time] = placedText(createdAt ?? '', now).split(', ');
  if (!day) return { day: 'No date', time: '' };
  const date = new Date(createdAt ?? '');
  if (time) return { day, time };
  const two = (n: number) => String(n).padStart(2, '0');
  const year = date.getFullYear() === now.getFullYear() ? '' : ` ${date.getFullYear()}`;
  return { day: `${date.getDate()} ${MONTHS[date.getMonth()]}${year}`, time: `${two(date.getHours())}:${two(date.getMinutes())}` };
}

/** "₦41,000" instead of "NGN 41,000", so the total leaves room for the name. */
export const shortTotal = (total: string) => total.replace(/^NGN\s*/, '₦');
