/**
 * The number shown for an order: the saved one (AM261223-0001). Older orders have none saved and keep
 * theirs: AM + the first 6 characters of the order's id.
 */
export function formatOrderDisplayId(order?: { _id?: string; orderNumber?: string } | null): string {
  if (order?.orderNumber) {
    return order.orderNumber;
  }

  return order?._id ? `AM${order._id.substring(0, 6).toUpperCase()}` : '—';
}
