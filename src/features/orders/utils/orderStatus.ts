import type { StatusChange } from '../../../services/types/order';

/**
 * The statuses of product orders, the same for buyers, sellers and admins (same rules as the website's
 * lib/orderStatus.js).
 * Who may set what: orderManage.ts and the server.
 */
const SAME: Record<string, string> = {
  Dispatch: 'Shipped',
  Dispatched: 'Shipped',
  OutforDelivery: 'Shipped',
  OnHold: 'Processing',
  Abandoned: 'Cancelled',
  Rejected: 'Cancelled',
  Canceled: 'Cancelled',
  'Cancel order': 'Cancelled',
  Return: 'Returned',
};

/** Older orders can have other words for the same. */
export function formatOrderStatus(status?: string): string {
  const name = status?.trim();
  return name ? SAME[name] ?? name : '—';
}

const WHO: Record<string, string> = { buyer: 'Customer', seller: 'Seller', admin: 'Admin', courier: 'Courier' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Changed by Customer, 25 Dec 2026", for an item's product or an order. "" for older changes. */
export function getChangedBy({ statusBy = '', statusAt }: StatusChange = {}): string {
  if (!statusAt || !(WHO[statusBy] || statusBy === 'system')) return '';
  const date = new Date(statusAt);
  const day = `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  return statusBy === 'system' ? `Closed automatically, ${day}` : `Changed by ${WHO[statusBy]}, ${day}`;
}
