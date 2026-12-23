import assert from 'node:assert/strict';
import test from 'node:test';

import type { AdminUserListItem } from '../types/adminUserManagement';
import { buildAdminUserCardActions } from './adminUserCardActions';

const offered = (user?: Partial<AdminUserListItem>) =>
  buildAdminUserCardActions(user ? { _id: '1', ...user } : null)
    .map((action) => action.id)
    .filter((id) => id.startsWith('approval'));

test('Approve and disapprove are offered for affiliates only, never the status they have', () => {
  assert.deepEqual(offered({ userRole: 'affiliate', affiliateStatus: 'Pending' }), ['approvalApproved', 'approvalDisapproved']);
  assert.deepEqual(offered({ userRole: 'affiliate', affiliateStatus: 'Approved' }), ['approvalDisapproved']);
  assert.deepEqual(offered({ userRole: 'affiliate' }), ['approvalDisapproved']);
  assert.deepEqual(offered({ userRole: 'affiliate', affiliateStatus: 'Disapproved' }), ['approvalApproved']);
  assert.deepEqual(offered({ userRole: 'customer' }), []);
  assert.deepEqual(offered(), []);
});
