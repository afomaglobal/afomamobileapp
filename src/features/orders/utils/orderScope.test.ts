import assert from 'node:assert/strict';
import { test } from 'node:test';

import { orderScopeGroups, orderScopeParams, type OrderScope } from './orderScope';

test('for the server: whole days in the own time, and never the names', () => {
  assert.deepEqual(orderScopeParams({ buyer: 'o1', buyerName: 'Chi', sellerName: 'Ada', from: '2026-12-01', to: '2026-12-31' }), {
    buyer: 'o1',
    from: new Date(2026, 11, 1).toISOString(),
    to: new Date(2027, 0, 1).toISOString(),
  });
  assert.deepEqual(orderScopeParams({}), {});
  assert.deepEqual(orderScopeParams({ type: 'products' }), { type: 'products' });
});

test('each filter that is on shows and can be taken off alone', () => {
  let scope: OrderScope = { buyer: 'o1', buyerName: 'Chi', from: '2026-12-24', to: '2026-12-24' };
  const groups = () => orderScopeGroups(scope, (next) => { scope = next; });
  assert.deepEqual(groups().map((g) => g.options[1].label), ['Chi', '24 Dec']);
  groups()[0].onChange('');
  assert.deepEqual(groups().map((g) => g.title), ['Ordered']);
  groups()[0].onChange('');
  assert.deepEqual([groups(), orderScopeParams(scope)], [[], {}]);
  assert.equal(orderScopeGroups({ from: '2026-11-25' }, () => {})[0].options[1].label, 'Since 25 Nov');
});
