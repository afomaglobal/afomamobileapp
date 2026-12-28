import type { ListFilterGroup } from '../../../components/list/ListTop';
import { keyText } from '../../dashboard/dashboardFigures';

/** Which orders a list was opened for, from a dashboard: days ("2026-12-24"), one buyer or one shop. */
export interface OrderScope {
  /** One of the buyer's orders: the server finds the others. */
  buyer?: string;
  buyerName?: string;
  seller?: string;
  sellerName?: string;
  from?: string;
  to?: string;
  /** Leaves out services: a seller has those under Service Orders. */
  type?: 'products';
}

/** Start of a day in the person's own time, like the dates in the lists. */
function dayStart(date: string, addDays = 0): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day + addDays).toISOString();
}

/** For the server: `from` included, `to` not. */
export const orderScopeParams = ({ buyer, seller, from, to, type }: OrderScope) => ({
  ...(buyer ? { buyer } : {}),
  ...(seller ? { seller } : {}),
  ...(type ? { type } : {}),
  ...(from ? { from: dayStart(from) } : {}),
  ...(to ? { to: dayStart(to, 1) } : {}),
});

function daysText({ from, to }: OrderScope): string {
  if (from && to) {
    return from === to ? keyText(from) : `${keyText(from)} – ${keyText(to)}`;
  }
  return from ? `Since ${keyText(from)}` : to ? `Until ${keyText(to)}` : '';
}

/** What is on, as filters of ListTop: each can only be taken off, then it is gone. */
export function orderScopeGroups(scope: OrderScope, onChange: (scope: OrderScope) => void): ListFilterGroup[] {
  const group = (title: string, everything: string, label: string, off: OrderScope): ListFilterGroup => ({
    title,
    options: [{ value: '', label: everything }, { value: 'on', label }],
    value: 'on',
    onChange: (value) => {
      if (!value) {
        onChange({ ...scope, ...off });
      }
    },
  });
  const days = daysText(scope);
  return [
    ...(scope.buyer
      ? [group('Buyer', 'All Buyers', scope.buyerName || 'One buyer', { buyer: undefined, buyerName: undefined })]
      : []),
    ...(scope.seller
      ? [group('Seller', 'All Sellers', scope.sellerName || 'One seller', { seller: undefined, sellerName: undefined })]
      : []),
    ...(days ? [group('Ordered', 'Any Time', days, { from: undefined, to: undefined })] : []),
  ];
}
