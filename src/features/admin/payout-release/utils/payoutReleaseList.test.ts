import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ReleasePayee } from '../types/payoutRelease';
import { findPeople, inFilter, payeeInitials, releaseFilters, releaseStatus } from './payoutReleaseList';

const person = (id: string, over: Partial<ReleasePayee> = {}): ReleasePayee => ({
  id, check: `c-${id}`, type: 'seller', name: `Person ${id}`, email: `${id}@shop.test`, amount: 1000, currency: 'NGN', method: 'transfer', account: null, linkSentAt: null, warnings: [], orders: [{ orderNo: `AM-${id}`, amount: 1000, currency: 'NGN' }], ...over,
});
const people = [
  person('a'),
  person('b', { type: 'affiliate', method: 'link' }),
  person('c', { warnings: ['Same phone'] }),
  person('d', { method: 'link', linkSentAt: '2026-12-20T10:00:00Z' }),
  person('e', { method: 'hold' }),
  person('f', { method: 'byHand', currency: 'CAD' }),
  person('g', { method: 'noEmail', email: null }),
];

test('one label per person, and every person is under exactly one filter', () => {
  assert.deepEqual(people.map((p) => releaseStatus(p).label), ['Ready', 'No Account', 'Check First', 'Link Sent', 'On Hold', 'Pay by Hand', 'No Email']);
  assert.deepEqual(releaseFilters(people).map((f) => f.count), [7, 1, 1, 2, 3]);
  assert.deepEqual(inFilter(people, 'blocked').map((p) => p.id), ['e', 'f', 'g']);
});

test('finds by name, email, order and payee', () => {
  const ids = (query: Parameters<typeof findPeople>[1]) => findPeople(people, query).map((p) => p.id).join('');
  assert.deepEqual(
    [ids({ search: ' person A ' }), ids({ search: 'b@shop' }), ids({ search: 'am-c' }), ids({ type: 'affiliate' }), ids({ type: 'affiliate', search: 'am-c' })],
    ['a', 'b', 'c', 'b', ''],
  );
  assert.equal(payeeInitials(people[0]), 'PA');
});
