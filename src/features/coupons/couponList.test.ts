import assert from 'node:assert/strict';
import test from 'node:test';

import {
  couponDiscountText,
  couponFilters,
  couponMinimumText,
  couponOwnerText,
  couponState,
  couponStatus,
  couponTerms,
  couponUseText,
} from './couponList';

const shop10 = {
  couponCode: 'SHOP10', couponType: 'fixed', discountAmount: 2000, minimumCartAmount: 10000, currency: 'NGN',
  usageCount: 3, usageLimitPerCoupon: 100, expirationDate: '2099-01-31T00:00:00.000Z',
  createdBy: { firstName: 'Ada', lastName: 'Obi', userRole: 'seller' },
};

test('counts come from the server', () => {
  assert.deepEqual(
    couponFilters({ all: 6, active: 3, expired: 2, used: 1 }).map((filter) => [filter.label, filter.count]),
    [['All', 6], ['Active', 3], ['Expired', 2], ['Used Up', 1]],
  );
  assert.equal(couponFilters()[0].count, undefined);
});

test('one state each, as at checkout', () => {
  const now = new Date('2026-06-15T12:00:00Z');
  const states = [
    {},
    { usageLimitPerCoupon: 0, usageCount: 9 },
    { usageLimitPerCoupon: 3, usageCount: 3 },
    { expirationDate: '2026-06-13', usageLimitPerCoupon: 3, usageCount: 3 },
  ].map((coupon) => couponState(coupon, now));
  assert.deepEqual(states, ['active', 'active', 'used', 'expired']);
  const ends = { expirationDate: '2026-06-14T00:00:00.000Z' };
  assert.deepEqual(
    ['2026-06-15T11:59:59Z', '2026-06-15T12:00:00Z'].map((at) => couponState(ends, new Date(at))),
    ['active', 'expired'],
    'works through its last day',
  );
  assert.equal(couponStatus({ expirationDate: '2020-01-01' }).label, 'Expired');
});

test('amounts, use and who made it in plain words', () => {
  assert.deepEqual([couponDiscountText(shop10), couponMinimumText(shop10)], ['NGN 2,000 off', 'from NGN 10,000']);
  assert.deepEqual([couponDiscountText({ couponType: 'percentage', discountAmount: 5 }), couponMinimumText({})], ['5% off', 'No minimum']);
  assert.equal(couponUseText(shop10), 'Used 3 of 100');
  assert.equal(couponUseText({}), 'Used 0');
  assert.deepEqual(couponTerms(shop10), ['from NGN 10,000', 'Ends Jan 31, 2099']);
  assert.deepEqual(couponTerms({}), ['No minimum', 'No end date']);
  assert.deepEqual([couponOwnerText(shop10), couponOwnerText({ createdBy: 's1' })], ['Ada Obi · Seller', '']);
});
