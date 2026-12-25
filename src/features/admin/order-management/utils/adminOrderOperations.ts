import type { AdminOrderDetail, AdminOrderListItem } from '../types/adminOrderManagement';

export function toAdminOrderListPatch(order: AdminOrderDetail): Partial<AdminOrderListItem> {
  return {
    _id: order._id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    createdAt: order.createdAt,
    userInfo: order.userInfo,
    cart: order.cart,
    currency: order.currency,
    conversionRate: order.conversionRate,
  };
}
