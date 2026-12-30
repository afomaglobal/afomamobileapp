import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { CartLineItem } from '../../../services/types/cart';
import { orderFilters, orderImage, orderDay, orderItems, orderShops, orderStatus, shortTotal, type OrderGroup } from './orderList';

const line = (productName: string, orderQuantiy: number, more = {}) =>
  ({ orderQuantiy, productData: { productName, seller: { storeTitle: 'Ada Crafts' }, ...more } }) as unknown as CartLineItem;

describe('order lists', () => {
  it('counts come from the server, and only pending orders ask for attention', () => {
    const filters = orderFilters({ all: 9, pending: 2 });
    assert.deepEqual(
      filters.map((f) => f.label),
      ['All', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled or Returned'],
    );
    assert.deepEqual(filters.filter((f) => f.alert).map((f) => [f.value, f.count]), [['pending', 2]]);
  });
  it("the status is the order's own, unless only a part of it was cancelled", () => {
    const label = (status: string, stage?: OrderGroup | null) => orderStatus({ status, stage }).label;
    assert.deepEqual([label('OnHold', 'processing'), label('Returned', 'closed'), label('Shipped')], ['Processing', 'Returned', 'Shipped']);
    assert.deepEqual([label('Cancelled', 'pending'), label('Processing', 'closed'), label('Odd', null), label('')], ['Pending', 'Cancelled', 'Odd', '—']);
  });
  it('says when only some items were sent', () => {
    const label = (status: string, stage: OrderGroup, ...words: string[]) =>
      orderStatus({ status, stage, cart: words.map((shippingStatus) => line('Pot', 1, { shippingStatus })) }).label;
    assert.equal(label('Processing', 'processing', 'Dispatch', 'Pending', 'Pending'), 'Partly Shipped');
    assert.equal(label('Shipped', 'processing', 'Dispatch', 'Processing'), 'Partly Shipped');
    assert.equal(label('Shipped', 'shipped', 'Dispatch', 'Cancelled'), 'Shipped');
    assert.equal(label('Delivered', 'delivered', 'Delivered', 'Pending'), 'Delivered');
  });
  it('says what was bought and from whom', () => {
    const cart = [
      line('Woven basket', 2),
      line('Clay pot', 1, { shippingStatus: 'Cancelled', images: [{ imageUrl: 'https://x.test/pot.jpg' }], seller: { firstName: 'Bola' } }),
    ];
    assert.deepEqual(orderItems({ cart }), { name: 'Woven basket +1 more', lines: ['3 items', '1 cancelled'] });
    assert.deepEqual(orderItems({ cart: [line('Mug', 1)] }), { name: 'Mug', lines: ['1 item'] });
    assert.deepEqual(orderItems({}), { name: '—', lines: [] });
    assert.equal(orderShops({ cart }), 'Ada Crafts +1 more shop');
    assert.equal(orderImage({ cart }), 'https://x.test/pot.jpg');
    assert.equal(orderImage({}), null);
  });
  it('puts orders under their day', () => {
    const now = new Date(2026, 11, 24, 15);
    assert.deepEqual(orderDay(new Date(2026, 11, 24, 12, 32), now), { day: 'Today', time: '12:32' });
    assert.deepEqual(orderDay(new Date(2026, 11, 23, 9, 5), now), { day: 'Yesterday', time: '09:05' });
    assert.deepEqual(orderDay(new Date(2026, 11, 20, 16, 5), now), { day: '20 December', time: '16:05' });
    assert.equal(orderDay(new Date(2025, 0, 3), now).day, '3 January 2025');
    assert.deepEqual(orderDay(undefined, now), { day: 'No date', time: '' });
  });
  it('shortens naira totals only', () => {
    assert.deepEqual([shortTotal('NGN 41,000'), shortTotal('CAD 41.00')], ['₦41,000', 'CAD 41.00']);
  });
});
