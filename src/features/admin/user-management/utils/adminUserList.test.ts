import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { AdminUserListItem } from '../types/adminUserManagement';
import { isUserWaiting, userEmail, userFilters, userRoleCard, userSocial, userStatus } from './adminUserList';

const ngozi: AdminUserListItem = {
  _id: 'u1',
  firstName: 'Ngozi',
  email: 'ngozi@x.test',
  country: 'Nigeria',
  userRole: 'affiliate',
  affiliateStatus: 'Pending',
  social_media: 'Instagram',
  social_media_handle: '@ngozi',
};

describe('admin users', () => {
  it('counts come from the server, and only affiliates to approve ask for attention', () => {
    const filters = userFilters({ all: 9, waiting: 2 });
    assert.equal(filters[0].count, 9);
    assert.deepEqual(filters.filter((f) => f.alert).map((f) => [f.label, f.count]), [['To Approve', 2]]);
  });
  it('says who somebody is in plain words', () => {
    assert.deepEqual([userRoleCard(ngozi), userEmail(ngozi), userSocial(ngozi)], [{ value: 'Affiliate', lines: ['Nigeria'] }, 'ngozi@x.test', 'Instagram: @ngozi']);
    assert.equal(userEmail({ _id: 'u2', email: 'a@x.test' }), '');
    assert.deepEqual(userRoleCard({ _id: 'u2', userRole: 'admin', fullAccess: true }), { value: 'Admin', lines: ['Full access'] });
    assert.deepEqual(userRoleCard({ _id: 'u2', userRole: 'customer', country: {} as string }), { value: 'Customer', lines: [] });
  });
  it('labels only affiliates who are not approved', () => {
    const label = (more: Partial<AdminUserListItem>) => userStatus({ ...ngozi, ...more })?.label;
    assert.deepEqual(
      [label({}), label({ affiliateStatus: 'Disapproved' }), label({ affiliateStatus: undefined }), label({ userRole: 'customer' })],
      ['To Approve', 'Not Approved', undefined, undefined],
    );
    assert.deepEqual([isUserWaiting(ngozi), isUserWaiting({ ...ngozi, userRole: 'customer' })], [true, false]);
  });
});
