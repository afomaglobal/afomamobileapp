import { ListAmount, ListCard, ListText } from '../../../../components/list/ListCard';
import { formatOrderDisplayId } from '../../../orders/utils/orderDisplay';
import { orderDay, orderImage, orderItems, orderStatus, shortTotal } from '../../../orders/utils/orderList';
import { formatServiceAppointmentSummary } from '../../../services/utils/serviceTypes';
import type { SellerOrderSummary } from '../types/sellerOrder';
import { formatSellerOrderListTotal, getSellerOrderCustomerName } from '../utils/sellerOrderDisplay';
import { getSellerServiceLines } from '../utils/sellerServiceOrder';

export interface SellerOrderCardProps {
  order: SellerOrderSummary;
  onPress: (order: SellerOrderSummary) => void;
}

export function SellerOrderCard({ order, onPress }: SellerOrderCardProps) {
  const customer = getSellerOrderCustomerName(order);
  const items = orderItems(order);
  const status = orderStatus(order);
  const total = shortTotal(formatSellerOrderListTotal(order));
  const { day, time } = orderDay(order.createdAt);
  // When the customer comes: a booked service is about its time.
  const appointments = getSellerServiceLines(order).map((line) => formatServiceAppointmentSummary(line, { buyer: false }));
  return (
    <ListCard
      title={customer}
      image={orderImage(order)}
      status={status}
      onPress={() => onPress(order)}
      end={<ListAmount spread value={total} lines={[...items.lines, time]} />}
      accessibilityLabel={[customer, items.name, ...appointments, status.label, total, day, formatOrderDisplayId(order)].filter(Boolean).join(', ')}
    >
      <ListText>{items.name}</ListText>
      {appointments.map((text, index) => (text ? <ListText key={index} lines={3}>{text}</ListText> : null))}
    </ListCard>
  );
}
