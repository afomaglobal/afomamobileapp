import type { AdminProductCardAction } from '../../../admin/product-management/components/AdminProductCardActionsMenu';

export function buildSellerCouponCardActions(): AdminProductCardAction[] {
  return [
    { id: 'view', label: 'View Coupon' },
    { id: 'edit', label: 'Edit Coupon' },
    { id: 'delete', label: 'Delete Coupon', destructive: true },
  ];
}

export function buildSellerCouponDetailMenuActions(): AdminProductCardAction[] {
  return buildSellerCouponCardActions().filter((action) => action.id !== 'view');
}
