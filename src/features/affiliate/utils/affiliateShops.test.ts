import '../../../testing/nativeStub';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { earnedLine, findShops, inShopFilter, joinedText, shopFilters } from './affiliateShops';

const shop = (name: string, earned: number | null) => ({ _id: name, name, joinedAt: '2026-06-01T10:00:00Z', earned });
const shops = [shop('Ada Crafts', 7000), shop('Old Shop', null), shop('New Shop', 0)];

test('what a shop earned: never a wrong amount when there is no rate', () => {
  const lines = shops.map((s) => earnedLine(s, 'NGN'));
  assert.match(lines[0].value, /7,000/);
  assert.deepEqual(lines[1], { value: 'Earned', hint: 'amount not ready yet' });
  assert.deepEqual(lines[2], { value: 'Nothing earned yet' });
  assert.equal(joinedText(shops[0]), 'Joined Jun 1, 2026');
});

test('search and filters', () => {
  assert.deepEqual(findShops(shops, ' shop NEW ').map((s) => s.name), ['New Shop']);
  assert.deepEqual(inShopFilter(shops, 'nothing').map((s) => s.name), ['New Shop']);
  assert.deepEqual(shopFilters(shops).map((f) => f.count), [3, 2, 1]);
});
