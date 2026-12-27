import { ListAmount, ListCard, ListText } from '../../../components/list/ListCard';
import type { OrderSummary } from '../../../services/types/order';
import { formatOrderDisplayId, formatOrderTotal } from '../utils/orderDisplay';
import { orderDay, orderImage, orderItems, orderShops, orderStatus, shortTotal } from '../utils/orderList';

/** One of the buyer's orders: what they bought comes first, then from whom. */
export function BuyerOrderCard({ order, onPress }: { order: OrderSummary; onPress: (order: OrderSummary) => void }) {
  const items = orderItems(order);
  const shops = orderShops(order);
  const status = orderStatus(order);
  const total = shortTotal(formatOrderTotal(order));
  const { day, time } = orderDay(order.createdAt);
  return (
    <ListCard
      title={items.name}
      image={orderImage(order)}
      status={status}
      onPress={() => onPress(order)}
      end={<ListAmount spread value={total} lines={[...items.lines, time]} />}
      accessibilityLabel={[items.name, shops, status.label, total, day, formatOrderDisplayId(order)].filter(Boolean).join(', ')}
    >
      {shops ? <ListText>{shops}</ListText> : null}
    </ListCard>
  );
}
