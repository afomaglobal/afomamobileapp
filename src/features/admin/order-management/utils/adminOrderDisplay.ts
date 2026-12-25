import type { AdminOrderListItem } from '../types/adminOrderManagement';
import { formatCustomerName } from '../../../orders/utils/orderDisplay';
import { orderStatusBadgeVariant } from '../../../seller/orders/utils/sellerOrderMappers';

export { orderStatusBadgeVariant };

export const ADMIN_ORDER_STATUS_FILTERS = [
  { label: 'All', value: '' as const },
  { label: 'Processing', value: 'Processing' as const },
  { label: 'Pending', value: 'Pending' as const },
  { label: 'Shipped', value: 'Shipped' as const },
  { label: 'Delivered', value: 'Delivered' as const },
  { label: 'Cancelled', value: 'Cancelled' as const },
  { label: 'On hold', value: 'OnHold' as const },
  { label: 'Abandoned', value: 'Abandoned' as const },
  { label: 'Returned', value: 'Returned' as const },
];

export function getAdminOrderCustomerName(order: AdminOrderListItem): string {
  const fromUserInfo = formatCustomerName(order.userInfo);
  if (fromUserInfo) {
    return fromUserInfo;
  }

  const legacyName = (order.userInfo as { name?: string } | undefined)?.name?.trim();
  return legacyName || '—';
}

export function getAdminOrderRouteId(order: AdminOrderListItem): string | undefined {
  return order._id;
}
