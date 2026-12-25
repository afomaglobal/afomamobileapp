import assert from 'node:assert/strict';
import test from 'node:test';

import { adminProductDecisions } from './adminProductDecisions';

test('the menu offers only the decisions that change something', () => {
  const offered = (productStatus: 'Pending' | 'Review' | 'Approved' | 'Disapproved') =>
    adminProductDecisions({ productStatus }).map((action) => action.label);
  assert.deepEqual(offered('Review'), ['Approve', 'Disapprove']);
  assert.deepEqual(offered('Pending'), ['Approve', 'Disapprove']);
  assert.deepEqual(offered('Approved'), ['Disapprove']);
  assert.deepEqual(offered('Disapproved'), ['Approve']);
});
