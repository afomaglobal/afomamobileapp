import assert from 'node:assert/strict';
import test from 'node:test';

import { formatOrderStatus, getChangedBy } from './orderStatus';

test('older words read the same', () => {
  assert.deepEqual(['Dispatch', 'Dispatched', 'OnHold', 'Abandoned', 'Delivered', undefined].map(formatOrderStatus), ['Shipped', 'Shipped', 'Processing', 'Cancelled', 'Delivered', '—']);
});

test('says who changed it', () => {
  const statusAt = '2026-12-25T12:00:00Z';
  assert.equal(getChangedBy({ statusBy: 'buyer', statusAt }), 'Changed by Customer, 25 Dec 2026');
  assert.equal(getChangedBy({ statusBy: 'admin', statusAt }), 'Changed by Admin, 25 Dec 2026');
  assert.equal(getChangedBy({ statusBy: 'system', statusAt }), 'Closed automatically, 25 Dec 2026');
  assert.equal(getChangedBy({}), '');
});
