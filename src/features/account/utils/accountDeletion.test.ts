import assert from 'node:assert/strict';
import test from 'node:test';

import type { AuthUser } from '../../auth/types';
import { accountDeletionCopy } from './accountDeletion';

const copyFor = (userRole: string) => accountDeletionCopy({ userRole } as AuthUser);

test('everyone is told what they lose when they delete their account', () => {
  assert.match(copyFor('affiliate').message, /links and coupons stop working.*must be paid first/);
  assert.match(copyFor('affiliate').summary, /links and coupons/);
  assert.match(copyFor('seller').message, /listings/);
  assert.equal(copyFor('seller').title, 'Delete seller account');
  for (const copy of [copyFor('customer'), accountDeletionCopy(null)]) {
    assert.match(copy.message, /cart and wishlist/);
    assert.doesNotMatch(copy.message, /coupons|listings/);
  }
});
