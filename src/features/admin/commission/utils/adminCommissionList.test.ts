import assert from 'node:assert/strict';
import test from 'node:test';

import type { AdminCommissionRecord } from '../types/adminCommission';
import { buildAdminCommissionCardActions } from './adminCommissionCardActions';
import { mapAdminCommissionRecordsToDisplayRows as toRows } from './adminCommissionDisplayMapper';
import {
  commissionEarned,
  commissionFilters,
  commissionInitials,
  commissionNotes,
  commissionPayee,
  commissionPayout,
  commissionSource,
  commissionStatus,
} from './adminCommissionList';

const sade = { _id: 's1', firstName: 'Sade', lastName: 'Okoro' };
const tunde = { _id: 's2', firstName: 'Tunde', lastName: 'Ade' };
const line = (seller: typeof sade, productName: string) => ({ productData: { productName, seller } });
const order = { _id: 'o1', orderNumber: 'AM261224-0001', cart: [line(sade, 'Mug'), line(sade, 'Bowl'), line(tunde, 'Scarf')] };
const sale = (over: Partial<AdminCommissionRecord> = {}): AdminCommissionRecord => ({
  _id: 'c1', orderId: order, seller: sade, payoutAmount: 10, payoutAmountLocal: 10000, payoutCurrency: 'NGN',
  commissionAmount: 2, payoutStatus: 'Pending', createdAt: '2026-12-03T12:00:00Z', ...over,
});
const disabled = (record: AdminCommissionRecord) =>
  buildAdminCommissionCardActions(toRows([record])[0]).filter((action) => action.disabled).map((action) => action.label);

test('counts come from the server', () => {
  assert.deepEqual(
    commissionFilters({ all: 5, pending: 2, inprocess: 1, paid: 1, cancelled: 1 }).map((filter) => [filter.label, filter.count]),
    [['All', 5], ['Pending', 2], ['In Process', 1], ['Paid', 1], ['Cancelled', 1]],
  );
});

test('one row per payee on an order, with only their own products and money', () => {
  const rows = toRows([
    sale(),
    sale({ _id: 'c2', payoutAmount: 5, payoutAmountLocal: 5000, commissionAmount: 1, payoutStatus: 'Paid', isPayout: true }),
    sale({ _id: 'c3', seller: tunde, payoutAmount: 8, payoutAmountLocal: 8, payoutCurrency: 'CAD' }),
    { _id: 'c4', orderId: order, userId: { _id: 'u1', firstName: 'Ngozi' }, affiliateAmount: 2, commissionAmount: 7, payoutAmountLocal: 2000, payoutCurrency: 'NGN', payoutStatus: 'Paid' },
    { _id: 'c5', orderId: order, userId: { _id: 'u2', firstName: 'Bola' }, affiliateAmount: 3, payoutStatus: 'Canceled' },
  ]);
  assert.deepEqual(
    rows.map((row) => [row.recipientName, commissionPayee(row), row.productNames, commissionPayout(row), commissionStatus(row).label]),
    [
      ['Sade Okoro', 'Seller', 'Mug, Bowl', 'NGN 15,000', 'Pending'],
      ['Tunde Ade', 'Seller', 'Scarf', 'CAD 8.00', 'Pending'],
      ['Ngozi', 'Affiliate', '—', 'NGN 2,000', 'Paid'],
      ['Bola', 'Affiliate', '—', 'CAD 3.00', 'Cancelled'],
    ],
  );
  assert.deepEqual(
    [commissionInitials(rows[0]), commissionSource(rows[0]), commissionEarned(rows[0]), commissionNotes(rows[0])],
    ['SO', 'AM261224-0001 · Dec 3, 2026', 'AFOMA earns NGN 3,000', ['NGN 10,000 left to pay']],
  );
  assert.equal(commissionEarned(rows[2]), 'AFOMA earns CAD 7.00');
  assert.equal(commissionEarned(rows[3]), '');
});

test('a cancelled item does not count, the rest of the order does', () => {
  const [row] = toRows([sale(), sale({ _id: 'c2', payoutStatus: 'Canceled' })]);
  assert.deepEqual([commissionPayout(row), row.payoutStatus, commissionNotes(row)], ['NGN 10,000', 'Pending', []]);
});

test('payouts without an order are shown, and wait until the fee is safe', () => {
  const fee = sale({
    seller: undefined, orderId: undefined, payoutAmount: undefined, payoutAmountLocal: undefined, commissionAmount: undefined,
    userId: { _id: 'u1', firstName: 'Ngozi' }, affiliateAmount: 7,
    rewardDescription: 'Subscription: Ada Crafts', payableFrom: '2999-01-22T10:00:00Z', warnings: ['Look.'],
  });
  const rows = toRows([fee, { ...fee, _id: 'c9' }]);
  assert.deepEqual(rows.map(commissionSource), Array(2).fill('Subscription: Ada Crafts · Dec 3, 2026'));
  assert.deepEqual(commissionNotes(rows[0]), ['Can be paid from Jan 22, 2999', 'Look.']);
  assert.deepEqual(disabled(fee), ['Pay This', 'Change Payout Status']);
  assert.deepEqual(disabled({ ...fee, payableFrom: '2020-01-01T00:00:00Z' }), []);
});

test('only what is still open can be paid', () => {
  assert.deepEqual(disabled(sale()), []);
  assert.deepEqual(disabled(sale({ payoutStatus: 'InProcess', isPayout: true })), ['Pay This Order']);
  for (const payoutStatus of ['Paid', 'Canceled']) {
    assert.deepEqual(disabled(sale({ payoutStatus })), ['Pay This Order', 'Change Payout Status'], payoutStatus);
  }
});
