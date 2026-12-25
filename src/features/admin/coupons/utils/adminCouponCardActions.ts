import type { AdminProductCardAction } from '../../product-management/components/AdminProductCardActionsMenu';
import type { AdminCouponListItem } from '../types/adminCoupons';
import { couponState } from '../../../coupons/couponList';

export function buildAdminCouponCardActions(coupon: AdminCouponListItem): AdminProductCardAction[] {
  return [
    { id: 'view', label: 'View Coupon' },
    { id: 'edit', label: 'Edit Coupon' },
    { id: 'preview', label: 'Notify All Users', disabled: couponState(coupon) !== 'active' },
    { id: 'delete', label: 'Delete Coupon', destructive: true },
  ];
}

export function buildAdminCouponDetailMenuActions(coupon: AdminCouponListItem): AdminProductCardAction[] {
  return buildAdminCouponCardActions(coupon).filter((action) => action.id !== 'view');
}
