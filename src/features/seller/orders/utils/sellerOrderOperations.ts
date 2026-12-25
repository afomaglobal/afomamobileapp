import type { SellerOrderDetail, SellerOrderSummary } from '../types/sellerOrder';
import { getSellerOrderLineItems } from './sellerOrderMappers';

export function toSellerOrderListPatch(order: SellerOrderDetail): Partial<SellerOrderSummary> {
  const lines = getSellerOrderLineItems(order);

  return {
    _id: order._id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    createdAt: order.createdAt,
    userInfo: order.userInfo,
    cart: lines,
    currency: order.currency,
    conversionRate: order.conversionRate,
  };
}
