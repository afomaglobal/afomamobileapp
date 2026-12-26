import '../../../../testing/nativeStub';

import assert from 'node:assert/strict';
import test from 'node:test';

import type { AdminCouponListItem } from '../types/adminCoupons';
import { buildAdminCouponCreatePayload, buildAdminCouponEditPayload, mapAdminCouponToFormValues } from './adminCouponValidation';

const coupon: AdminCouponListItem = {
  _id: 'c1', couponCode: 'NGOZI5', couponType: 'percentage', discountAmount: 5, minimumCartAmount: 1000,
  expirationDate: '2099-01-31T00:00:00.000Z', usageLimitPerCoupon: null, usageLimitPerCustomer: 1, createdBy: 'a1',
};

test("an affiliate's coupon without a limit is saved as it is", () => {
  const { payload, errors } = buildAdminCouponEditPayload(mapAdminCouponToFormValues(coupon), coupon);
  assert.deepEqual(errors, {});
  assert.deepEqual([payload?.usageLimitPerCoupon, payload?.createdBy], [null, 'a1']);
});

test('a coupon with a limit, and a new one, still need it', () => {
  const values = { ...mapAdminCouponToFormValues(coupon), usageLimitPerCoupon: '' };
  const edited = buildAdminCouponEditPayload(values, { ...coupon, usageLimitPerCoupon: 5 });
  assert.deepEqual([edited.errors.usageLimitPerCoupon, edited.payload], ['Usage limit per coupon is required', undefined]);
  assert.ok(buildAdminCouponCreatePayload(values, 'admin').errors.usageLimitPerCoupon);
});
