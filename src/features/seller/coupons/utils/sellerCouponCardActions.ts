import type { AdminProductCardAction } from '../../../admin/product-management/components/AdminProductCardActionsMenu';

/** `canShare`: the coupon works now. */
export function buildSellerCouponCardActions(canShare: boolean): AdminProductCardAction[] {
  return [
    { id: 'share', label: 'Share Link', disabled: !canShare },
    { id: 'view', label: 'View Coupon' },
    { id: 'edit', label: 'Edit Coupon' },
    { id: 'delete', label: 'Delete Coupon', destructive: true },
  ];
}

export function buildSellerCouponDetailMenuActions(canShare: boolean): AdminProductCardAction[] {
  return buildSellerCouponCardActions(canShare).filter((action) => action.id !== 'view');
}
