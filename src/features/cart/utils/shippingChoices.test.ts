import assert from 'node:assert/strict';
import { test } from 'node:test';

import { shippingChoices } from './shippingChoices';

const options = [5, 3, 1, 4, 2].map((rate) => ({ id: `s${rate}`, rate }));
const ids = (chosen: string, all = false) => shippingChoices(options, chosen, all).shown.map((o) => o.id).join();

test('three cheapest at first, all on request, and the chosen one never disappears', () => {
  assert.equal(ids('s1'), 's1,s2,s3');
  assert.equal(ids('s5'), 's1,s2,s3,s5');
  assert.equal(ids('s1', true), 's1,s2,s3,s4,s5');
  assert.deepEqual([shippingChoices(options, 's1', false).hidden, shippingChoices(options, 's5', false).hidden], [2, 1]);
});

test('the cheapest is marked only when it really is', () => {
  assert.equal(shippingChoices(options, 's5', false).cheapestId, 's1');
  assert.equal(shippingChoices([{ id: 'a', rate: 1 }, { id: 'b', rate: 1 }], 'a', false).cheapestId, '');
  assert.equal(shippingChoices([{ id: 'a', rate: 1 }], 'a', false).cheapestId, '');
});
