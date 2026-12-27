import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SellerOfferItem } from './sellerOffersApi';
import { findOffers, inOfferFilter, offerDay, offerFilters, offerHint, offerPlace, offerStatus } from './sellerOffersList';

const item = (id: string, over: Partial<SellerOfferItem> = {}): SellerOfferItem => ({
  source: 'wishlist', product: { _id: id, name: `Mug ${id}` }, buyers: 2, waiting: 2, lastAt: '2026-12-20T12:00:00Z', lastOfferAt: null, ...over,
});
const items = [
  item('a', { source: 'cart', waiting: 1, lastOfferAt: '2026-12-10T12:00:00Z' }),
  item('b'),
  item('c', { waiting: 0, buyers: 1, lastOfferAt: '2026-12-21T12:00:00Z' }),
];

test('says who is waiting, and counts each product under one filter', () => {
  assert.deepEqual(items.map((i) => offerStatus(i).label), ['Waiting', 'Waiting', 'Offer Sent']);
  assert.deepEqual(items.map(offerHint), ['1 without an offer', '', 'Sent Dec 21, 2026']);
  assert.deepEqual([offerPlace(items[0]), offerDay(items[0])], ['Left in cart', 'Dec 20, 2026']);
  assert.deepEqual(offerFilters(items).map((f) => f.count), [3, 2, 1]);
  assert.deepEqual(inOfferFilter(items, 'sent').map((i) => i.product._id), ['c']);
});

test('finds by name and place', () => {
  const ids = (query: Parameters<typeof findOffers>[1]) => findOffers(items, query).map((i) => i.product._id).join('');
  assert.deepEqual([ids({}), ids({ search: ' B mug ' }), ids({ place: 'cart' }), ids({ place: 'cart', search: 'b' })], ['abc', 'b', 'a', '']);
});
