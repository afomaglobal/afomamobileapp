import '../../../testing/nativeStub';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { earnedLine, findShops, inShopFilter, joinedText, shopFilters, sourceLabel, topShops } from './affiliateShops';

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

test('dashboard: the shops that earned most first, and whether each pays', () => {
  const rows = topShops([{ ...shops[2], paying: false }, { ...shops[0], paying: true, storeSlug: 'ada' }, shops[1]], 'NGN');
  assert.deepEqual(rows.map((r) => [r.label, r.detail, r.slug]), [
    ['Ada Crafts', 'Pays a subscription', 'ada'],
    ['New Shop', 'No paid subscription', undefined],
    ['Old Shop', 'Joined Jun 1, 2026', undefined],
  ]);
  assert.equal(rows[2].value, '–');
  assert.equal(sourceLabel('coupon'), 'Your coupons');
});
