import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import type { OrderSummary } from '../../../services/types/order';
import { formatCommissionOrderId } from '../../account/utils/referralEarningsDisplay';
import { mapAdminCommissionRecordsToDisplayRows } from '../../admin/commission/utils/adminCommissionDisplayMapper';
import { toAdminOrderListPatch } from '../../admin/order-management/utils/adminOrderOperations';
import { formatSellerEarningOrderId } from '../../seller/earnings/utils/sellerEarningsDisplay';
import { toSellerOrderListPatch } from '../../seller/orders/utils/sellerOrderOperations';
import { formatDashboardOrderId } from '../../seller/utils/sellerDashboardDisplay';
import { filterCustomerOrdersList } from './customerOrderListFilters';
import { getOrderListAccessibilityLabel } from './orderListDisplay';
import { orderMatchesSearch } from './orderListFilters';
import { formatOrderDisplayId } from './orderNumber';

const _id = '6949a1b2c3d4e5f601234567';
const saved = { _id, orderNumber: 'AM261223-0001' };
const older = { _id };

test('orders show their saved number, older ones the one they had', () => {
  assert.equal(formatOrderDisplayId(saved), 'AM261223-0001');
  assert.equal(formatOrderDisplayId(older), 'AM6949A1');
  assert.deepEqual([formatOrderDisplayId(), formatOrderDisplayId(null), formatOrderDisplayId({})], ['—', '—', '—']);
});

test('every list shows the same number', () => {
  for (const [order, number] of [[saved, 'AM261223-0001'], [older, 'AM6949A1']] as const) {
    assert.equal(formatCommissionOrderId({ orderId: order }), number, 'referral earnings');
    assert.equal(formatSellerEarningOrderId({ _id: 'c1', orderId: order }), number, 'seller earnings');
    assert.equal(formatDashboardOrderId(order), number, 'seller dashboard');
    assert.ok(getOrderListAccessibilityLabel(order as OrderSummary).startsWith(`Order ${number},`), 'read aloud');
  }
});

test('the admin payout list shows it on the seller, affiliate and referral rows', () => {
  const seller = { _id: 's1', firstName: 'Sade' };
  const numbers = (orderId: typeof saved | typeof older) =>
    mapAdminCommissionRecordsToDisplayRows([
      { _id: 'c1', seller, commissionAmount: 1, payoutAmount: 9, orderId: { ...orderId, cart: [{ productData: { seller } }] } },
      { _id: 'c2', userId: { _id: 'u1' }, affiliateAmount: 2, orderId },
      { _id: 'c3', userId: { _id: 'u2' }, referralAmount: 1, orderId },
    ]).map((row) => [row.type, row.orderDisplayId]);
  assert.deepEqual(numbers(saved), [['seller', 'AM261223-0001'], ['affiliate', 'AM261223-0001'], ['referral', 'AM261223-0001']]);
  assert.deepEqual(numbers(older), [['seller', 'AM6949A1'], ['affiliate', 'AM6949A1'], ['referral', 'AM6949A1']]);
});

test('a list row keeps its number after the order is updated', () => {
  assert.equal(toAdminOrderListPatch({ ...saved, status: 'Shipped' }).orderNumber, 'AM261223-0001');
  assert.equal(toSellerOrderListPatch({ ...saved, status: 'Shipped' }).orderNumber, 'AM261223-0001');
});

test('orders are found by either number, whole or in part', () => {
  const orders = [saved, { _id: 'ffffffb2c3d4e5f601234567' }] as OrderSummary[];
  for (const [text, found] of [['am261223-0001', 0], ['0001', 0], ['AMFFFFFF', 1]] as const) {
    assert.deepEqual(filterCustomerOrdersList(orders, '', text), [orders[found]], text);
    assert.deepEqual(orders.filter((o) => orderMatchesSearch(o, text)), [orders[found]], text);
  }
  assert.deepEqual(filterCustomerOrdersList(orders, '', 'AM261224'), []);
});

test('no other file makes an order number of its own', () => {
  const own = readdirSync('src', { recursive: true })
    .map(String)
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\./.test(file) && /`#?AM\$\{/.test(readFileSync(join('src', file), 'utf8')))
    .map((file) => file.replaceAll('\\', '/'));
  assert.deepEqual(own, ['features/orders/utils/orderNumber.ts']);
});
