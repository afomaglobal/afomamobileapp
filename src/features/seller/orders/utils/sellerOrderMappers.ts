import type { CartLineItem } from '../../../../services/types/cart';
import { formatOrderStatus } from '../../../orders/utils/orderStatus';
import type { SellerOrderDetail, SellerOrderSummary } from '../types/sellerOrder';

export function getSellerOrderLineItems(order: SellerOrderSummary | SellerOrderDetail): CartLineItem[] {
  if ('filteredCart' in order && order.filteredCart?.length) {
    return order.filteredCart;
  }

  return order.cart ?? [];
}

export function getSellerOrderItemCount(order: SellerOrderSummary | SellerOrderDetail): number {
  return getSellerOrderLineItems(order).length;
}

export function getSellerOrderCarrierLabel(order: SellerOrderSummary | SellerOrderDetail): string | undefined {
  const firstLine = getSellerOrderLineItems(order)[0];
  if (!firstLine) {
    return undefined;
  }

  if (firstLine.shippingRate === -1) {
    return 'Free Shipping';
  }

  const carrier = (firstLine.shippingService as { carrier_name?: string } | undefined)?.carrier_name;
  return carrier?.trim() || undefined;
}

/** Display label for order-level status (distinct from line fulfillment). */
export const formatSellerOrderStatus = formatOrderStatus;

export function orderStatusBadgeVariant(
  status?: string,
): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'Delivered') {
    return 'success';
  }

  if (status === 'Cancelled' || status === 'Cancel order') {
    return 'danger';
  }

  if (
    status === 'Processing' ||
    status === 'Pending' ||
    status === 'Dispatched' ||
    status === 'Dispatch' ||
    status === 'Shipped' ||
    status === 'OutforDelivery'
  ) {
    return 'warning';
  }

  return 'neutral';
}
