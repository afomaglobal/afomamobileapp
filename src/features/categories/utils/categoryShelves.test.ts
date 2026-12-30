import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Product } from '../../../services/types/product';
import { categoryShelves, listingCount, shelfProducts } from './categoryShelves';

const live = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ _id: String(i), productStatus: 'Approved', status: 1 }) as Product);

test('a shelf shows live products only, four at most, and never one alone in a second row', () => {
  assert.equal(shelfProducts(live(6)).length, 4);
  assert.equal(shelfProducts(live(3)).length, 2);
  assert.equal(shelfProducts(live(1)).length, 1);
  assert.deepEqual(shelfProducts([{ ...live(1)[0], productStatus: 'Pending' }, { ...live(1)[0], status: 0 }] as Product[]), []);
  assert.deepEqual(shelfProducts(undefined), []);
});

test('full shelves first, then in the order given; none for a category with nothing in stock', () => {
  const categories = ['one', 'two', 'empty', 'four', 'alsoTwo'].map((_id) => ({ _id }));
  const byId = new Map([['one', live(1)], ['two', live(2)], ['empty', []], ['four', live(4)], ['alsoTwo', live(2)]]);
  assert.deepEqual(categoryShelves(categories, byId).map((s) => s.category._id), ['four', 'two', 'alsoTwo', 'one']);
  assert.deepEqual(categoryShelves(categories, new Map()), []);
});

test('the count is only shown when the full number is known', () => {
  assert.equal(listingCount(1, undefined, false, 'service'), '1 service');
  assert.equal(listingCount(12, 40, true, 'product'), '40 products');
  assert.equal(listingCount(12, undefined, true, 'product'), null);
  assert.equal(listingCount(0, 0, false, 'product'), null);
});
