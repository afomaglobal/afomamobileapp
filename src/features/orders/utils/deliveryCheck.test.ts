import assert from 'node:assert/strict';
import test from 'node:test';

import type { CartLineItem } from '../../../services/types/cart';
import type { OrderDelivery } from '../../../services/types/order';
import { canReportProblem, closedWithoutAnswer, getDeliveryItems, getShopDeliveryText } from './deliveryCheck';

const line = (_id: string, shippingStatus = 'Dispatch') =>
  ({ productData: { _id, productName: `Mug ${_id}`, shippingStatus } }) as CartLineItem;
const waiting = (productId: string): OrderDelivery => ({ productId, state: 'waiting' });

test('only dispatched items that were not cancelled or returned are asked about', () => {
  const names = (order: Parameters<typeof getDeliveryItems>[0]) => getDeliveryItems(order).map((item) => item.name);
  assert.deepEqual(names({ status: 'Shipped', cart: [line('1'), line('2')], deliveries: [waiting('1')] }), ['Mug 1']);
  assert.deepEqual(names({ status: 'Cancelled', cart: [line('1'), line('2', 'Cancelled')], deliveries: [waiting('1'), waiting('2')] }), ['Mug 1']);
  assert.deepEqual(names({ status: 'Cancelled', cart: [line('1')], deliveries: [waiting('1')] }), []);
  assert.deepEqual(names({ status: 'Shipped', cart: [line('1')] }), []);
});

test('an order that closed without an answer says so, others keep their status', () => {
  const closed: OrderDelivery = { productId: '1', state: 'closed' };
  assert.equal(closedWithoutAnswer({ status: 'Delivered', deliveries: [closed] }), true);
  assert.equal(closedWithoutAnswer({ status: 'Delivered', deliveries: [{ ...closed, state: 'received' }] }), false);
  assert.equal(closedWithoutAnswer({ status: 'Returned', deliveries: [closed] }), false);
  assert.equal(closedWithoutAnswer({ status: 'Delivered' }), false);
});

test('the shop reads what the buyer reported', () => {
  assert.equal(
    getShopDeliveryText({ productId: '1', state: 'problem', problem: { reason: 'damaged', message: 'Broken' } }),
    'Problem reported: It is damaged or parts are missing - "Broken"',
  );
});

test('the buyer can report a problem until they said it arrived, also after it closed', () => {
  const can = (entry: Partial<OrderDelivery>) => canReportProblem({ productId: '1', state: 'waiting', ...entry });
  assert.deepEqual(
    [can({}), can({ state: 'closed', by: 'system' }), can({ state: 'received', by: 'courier' }), can({ state: 'received', by: 'buyer' }), can({ state: 'problem' })],
    [true, true, true, false, false],
  );
});
