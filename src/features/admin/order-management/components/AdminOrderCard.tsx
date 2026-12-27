import { ListAmount, ListCard, ListText } from '../../../../components/list/ListCard';
import { formatOrderDisplayId, formatOrderTotal } from '../../../orders/utils/orderDisplay';
import { orderDay, orderImage, orderItems, orderShops, orderStatus, shortTotal } from '../../../orders/utils/orderList';
import type { AdminOrderListItem } from '../types/adminOrderManagement';
import { getAdminOrderCustomerName } from '../utils/adminOrderDisplay';

export interface AdminOrderCardProps {
  order: AdminOrderListItem;
  onPress: (order: AdminOrderListItem) => void;
}

export function AdminOrderCard({ order, onPress }: AdminOrderCardProps) {
  const customer = getAdminOrderCustomerName(order);
  const items = orderItems(order);
  const shops = orderShops(order);
  const status = orderStatus(order);
  const total = shortTotal(formatOrderTotal(order));
  const { day, time } = orderDay(order.createdAt);
  return (
    <ListCard
      title={customer}
      image={orderImage(order)}
      status={status}
      onPress={() => onPress(order)}
      end={<ListAmount spread value={total} lines={[...items.lines, time]} />}
      accessibilityLabel={[customer, items.name, shops, status.label, total, day, formatOrderDisplayId(order)].filter(Boolean).join(', ')}
    >
      <ListText>{items.name}</ListText>
      {shops ? <ListText>{shops}</ListText> : null}
    </ListCard>
  );
}
