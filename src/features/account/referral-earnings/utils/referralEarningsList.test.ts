import '../../../../testing/nativeStub';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  affiliateEarnedFrom,
  affiliateEarningHold,
  affiliateEarningItems,
  affiliateEarningSource,
  affiliateEarningStatus,
  affiliateEarningTitle,
  affiliateFilters,
} from './referralEarningsList';

const line = (productName: string, orderQuantiy: number, totalAmountDisplay: number | null) => ({
  orderQuantiy,
  totalAmount: 5,
  totalAmountDisplay,
  productData: { productName },
});

test('an order shows its products, number and where it came from', () => {
  const row = {
    payoutStatus: 'InProcess',
    createdAt: '2026-12-23T10:00:00Z',
    displayCurrency: 'NGN',
    earnedFrom: ['link', 'coupon'],
    orderId: { _id: 'o1', orderNumber: 'AM261223-0001', cart: [line('Basket', 2, 70000), line('Mask', 1, null)] },
  };
  assert.equal(affiliateEarningTitle(row), 'Basket, Mask');
  assert.match(affiliateEarningSource(row), /^AM261223-0001 · .*2026/);
  assert.equal(affiliateEarnedFrom(row), 'Your link, Coupon');
  assert.equal(affiliateEarningStatus(row).label, 'In Process');
  assert.equal(affiliateEarningHold(row), '');
  const [basket, mask] = affiliateEarningItems(row);
  assert.match(`${basket.quantity} ${basket.total}`, /^2 .*70,000/);
  assert.match(mask.total, /CAD/, 'no rate: in CAD');
});

test('a subscription fee shows the shop and from when it is paid out', () => {
  const row = { description: 'Subscription: Ada Crafts', earnedFrom: ['shop'], payableFrom: '2027-01-22T10:00:00Z' };
  assert.equal(affiliateEarningTitle(row), 'Subscription: Ada Crafts');
  assert.equal(affiliateEarnedFrom(row), 'Shop you brought');
  assert.match(affiliateEarningHold(row), /^Paid out from .*22.*2027/);
  assert.equal(affiliateEarningTitle({}), 'Deleted order');
});

test('each filter shows its own count, and none from an older server', () => {
  const counts = { all: 9, pending: 5, inprocess: 1, paid: 2, cancelled: 1 };
  assert.deepEqual(affiliateFilters(counts).map((f) => [f.label, f.count]), [
    ['All', 9], ['Pending', 5], ['In Process', 1], ['Paid', 2], ['Cancelled', 1],
  ]);
  assert.equal(affiliateFilters()[0].count, undefined);
});
