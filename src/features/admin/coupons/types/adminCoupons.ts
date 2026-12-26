export type AdminCouponType = 'percentage' | 'fixed';

export const ADMIN_COUPON_TYPES: AdminCouponType[] = ['percentage', 'fixed'];

export interface AdminCouponPopulatedUser {
  _id?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  userRole?: string;
}

/** List items from GET /coupon/created-by/{id} — populated createdBy. */
export interface AdminCouponListItem {
  _id?: string;
  couponCode?: string;
  couponType?: AdminCouponType | string;
  discountAmount?: number;
  /** Currency the amounts were entered in (seller's currency, or CAD for admin). */
  currency?: string;
  /** CAD to `currency` rate when the coupon was saved. */
  rateAtCreation?: number;
  /** CAD value saved with the coupon (non-CAD coupons). */
  discountAmountCad?: number;
  description?: string;
  minimumCartAmount?: number;
  expirationDate?: string;
  usageLimitPerCoupon?: number | null;
  usageLimitPerCustomer?: number;
  usageCount?: number;
  createdBy?: AdminCouponPopulatedUser | string;
  __v?: number;
}

/** GET /coupon/:id — same keys; createdBy typically string id. */
export type AdminCouponDetailRecord = AdminCouponListItem;

export type AdminCouponListTabId = 'admin' | 'seller';

export interface CreateAdminCouponPayload {
  couponCode: string;
  couponType: AdminCouponType;
  description?: string;
  discountAmount: number;
  minimumCartAmount: number;
  expirationDate: string;
  /** null: no limit. */
  usageLimitPerCoupon: number | null;
  usageLimitPerCustomer: number;
  createdBy: string;
}

export type UpdateAdminCouponPayload = CreateAdminCouponPayload;

/** Raw POST response — parsed inside adminCouponsApi. */
export interface CreateAdminCouponApiResponse {
  message?: string;
  coupon?: AdminCouponDetailRecord;
}

export interface AdminCouponMutationResult {
  message?: string;
  coupon: AdminCouponDetailRecord;
}

export interface AdminCouponFormValues {
  couponCode: string;
  couponType: AdminCouponType | '';
  description: string;
  discountAmount: string;
  minimumCartAmount: string;
  expirationDate: string;
  usageLimitPerCoupon: string;
  usageLimitPerCustomer: string;
}
