import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { BellNotification } from '../types';
import { notificationView, shortAge } from './notificationView';

const words = (n: Partial<BellNotification>) => Object.values(notificationView({ _id: '1', ...n })).join(' | ');

test('each kind says what happened, in plain words', () => {
  const product = { id: 'p1', name: 'Raffia Bag', offerDetails: 'Flat 10% - use code ADA10' };
  const offer = 'offer | 10% off Raffia Bag | Use code ADA10 | Add to Cart';
  assert.equal(words({ product, couponId: { couponCode: 'ADA10', discountAmount: 10, couponType: 'percentage' } as never }), offer);
  assert.equal(words({ product }), offer); // the coupon was deleted since
  const fixed = (discountAmount: number, currency: string) =>
    notificationView({ _id: '1', couponId: { couponCode: 'A5', discountAmount, couponType: 'fixed', currency } as never }).title;
  assert.equal(fixed(5000, 'ngn'), 'NGN 5,000 off all products');
  assert.equal(fixed(1234567.5, 'CAD'), 'CAD 1,234,567.50 off all products');
  assert.equal(words({}), 'offer | Special offer |  | ');
  assert.equal(
    words({ type: 'new_products', productIds: ['a', 'b'], product: { name: 'Ada added 2 new listings', offerDetails: 'Stool, Basket' } }),
    'shop | Ada added 2 new listings | Stool, Basket | Visit Shop',
  );
  assert.equal(
    words({ type: 'wishlist_saved', product: { name: 'New wishlist save', offerDetails: '3 people have Stool on their wishlist' } }),
    'wishlist | 3 people have Stool on their wishlist |  | Send Offer',
  );
  assert.equal(
    words({ type: 'cart_waiting', product: { name: 'Left in a cart', offerDetails: 'A buyer has your Stool in the cart. Send an offer to help close the sale.' } }),
    'cart | A buyer has your Stool in the cart. |  | Send Offer',
  );
});

test('how long ago', () => {
  const now = new Date(2026, 2, 1, 12).getTime();
  const at = (minutes: number) => shortAge(new Date(now - minutes * 60000).toISOString(), now);
  assert.deepEqual([0, 12, 200, 3000, 60 * 24 * 10].map(at), ['now', '12m', '3h', '2d', '19 Feb']);
  assert.equal(shortAge(undefined), '');
});
