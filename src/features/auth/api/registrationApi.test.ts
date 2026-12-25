import '../../../testing/nativeStub';

import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { apiClient } from '../../../services/api/client';
import { setAdminAffiliateStatus } from '../../admin/user-management/api/adminUserManagementApi';
import { resolveAdminUserListStatusChips } from '../../admin/user-management/utils/adminUserDisplay';
import { registerAffiliate } from './registrationApi';

let sent: Array<[method?: string, url?: string, body?: unknown]> = [];
let answer = { status: 201, data: {} as unknown };
apiClient.interceptors.request.clear(); // reads the phone's sign-in
apiClient.defaults.adapter = async (config) => {
  sent.push([config.method, config.url, JSON.parse(String(config.data))]);
  const response = { ...answer, statusText: '', headers: {}, config };
  if (answer.status >= 400) throw Object.assign(new Error('failed'), { isAxiosError: true, config, response });
  return response;
};
beforeEach(() => {
  sent = [];
  answer = { status: 201, data: {} };
});

test('an affiliate application goes to the server as filled in', async () => {
  const application = { firstName: 'Ngozi', lastName: 'Eze', email: 'ngozi@x.test', phone: '+2348031234567', userRole: 'affiliate' as const, country: 'Nigeria', countryCode: 'NG' };
  await registerAffiliate(application);
  assert.deepEqual(sent, [['post', '/users', application]]);
});

test('an email already in use: the reason is passed on', async () => {
  answer = { status: 403, data: { message: 'User already exists' } };
  await assert.rejects(
    registerAffiliate({ firstName: 'N', lastName: 'E', email: 'n@x.test', userRole: 'affiliate', country: 'Nigeria' }),
    /already exists/,
  );
});

test('an admin approves or disapproves an affiliate', async () => {
  await setAdminAffiliateStatus('u1', 'Approved');
  await setAdminAffiliateStatus('u1', 'Disapproved');
  assert.deepEqual(sent.map(([method, url, body]) => [method, url?.replace(/^.*(?=\/users)/, ''), body]), [
    ['put', '/users/affiliate-status/u1', { status: 'Approved' }],
    ['put', '/users/affiliate-status/u1', { status: 'Disapproved' }],
  ]);
});

test('the user list marks affiliates who are not approved, and nobody else', () => {
  const marks = (user: object) =>
    resolveAdminUserListStatusChips({ _id: 'u1', ...user }).filter((chip) => chip.id === 'approval').map((chip) => chip.label);
  assert.deepEqual(marks({ userRole: 'affiliate', affiliateStatus: 'Pending' }), ['Waiting for approval']);
  assert.deepEqual(marks({ userRole: 'affiliate', affiliateStatus: 'Disapproved' }), ['Not approved']);
  for (const user of [{ userRole: 'affiliate', affiliateStatus: 'Approved' }, { userRole: 'affiliate' }, { userRole: 'customer', affiliateStatus: 'Pending' }]) {
    assert.deepEqual(marks(user), []);
  }
});
