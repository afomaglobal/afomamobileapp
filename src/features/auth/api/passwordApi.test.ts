import '../../../testing/nativeStub';

import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { apiClient } from '../../../services/api/client';
import { isPublicPostPath } from '../../../services/api/publicCatalogPaths';
import {
  askPasswordCode,
  changePassword,
  hasPassword,
  refusal,
  removePassword,
  setPasswordWithCode,
  signInWithPassword,
} from './passwordApi';

const user = { userId: 'u1', accessToken: 'a.b.c' };
let sent: unknown[] = [];
let answer: [status: number, data: unknown] = [200, {}];
apiClient.interceptors.request.clear(); // reads the phone's sign-in
apiClient.defaults.adapter = async (config) => {
  sent.push([config.method, config.url, config.data && JSON.parse(String(config.data))]);
  const [status, data] = answer;
  const response = { status, data, statusText: '', headers: {}, config };
  if (status >= 400) throw Object.assign(new Error('failed'), { isAxiosError: true, config, response });
  return response;
};
beforeEach(() => {
  sent = [];
});
const refusedWith = (status: string, message: RegExp) => (error: Error) =>
  refusal(error) === status && message.test(error.message);

test('A right password signs in, or asks for the emailed code as well', async () => {
  answer = [200, { success: true, user }];
  assert.deepEqual(await signInWithPassword('ada@x.test', 'green river lamp'), { kind: 'signedIn', user });
  assert.deepEqual(sent, [['post', '/users/password/sign-in', { email: 'ada@x.test', password: 'green river lamp' }]]);
  answer = [200, { success: false, status: 'PASSWORD_CONFIRM_EMAIL', email: 'ada@x.test', otpToken: 't' }];
  assert.deepEqual(await signInWithPassword('ada@x.test', 'x'), { kind: 'confirmEmail', email: 'ada@x.test', otpToken: 't' });
});

test("Every refusal keeps the server's words and says which it is", async () => {
  answer = [400, { success: false, status: 'PASSWORD_WRONG', message: "That email and password don't match." }];
  await assert.rejects(signInWithPassword('a@x.test', 'x'), refusedWith('PASSWORD_WRONG', /don't match/));
  answer = [429, { success: false, status: 'PASSWORD_LOCKED', message: 'Too many wrong passwords.' }];
  await assert.rejects(signInWithPassword('a@x.test', 'x'), refusedWith('PASSWORD_LOCKED', /Too many/));
  answer = [200, { success: false, status: 'NO_ACCOUNT', message: "We couldn't find an account with that email." }];
  await assert.rejects(askPasswordCode('a@x.test'), refusedWith('NO_ACCOUNT', /couldn't find/));
  answer = [400, { success: false, status: 'PASSWORD_WEAK', message: 'Too easy to guess.' }];
  await assert.rejects(setPasswordWithCode('123456', 't', 'password1'), refusedWith('PASSWORD_WEAK', /easy/));
  answer = [400, { message: 'Too easy to guess.', code: 'PASSWORD_WEAK' }];
  await assert.rejects(changePassword('a', 'password1'), refusedWith('PASSWORD_WEAK', /easy/));
});

test('Setting, changing and removing it answer the new session', async () => {
  answer = [200, { success: true, user }];
  assert.deepEqual(await setPasswordWithCode('123456', 't', 'green river lamp'), user);
  assert.deepEqual(await changePassword('green river lamp', 'yellow desk cloud'), user);
  assert.deepEqual(await removePassword('yellow desk cloud'), user);
  assert.deepEqual(sent, [
    ['post', '/users/password/reset', { otp: '123456', otpToken: 't', password: 'green river lamp' }],
    ['put', '/users/password', { currentPassword: 'green river lamp', password: 'yellow desk cloud' }],
    ['post', '/users/password/remove', { currentPassword: 'yellow desk cloud' }],
  ]);
  answer = [200, { hasPassword: true }];
  assert.equal(await hasPassword(), true);
});

test('Only signing in and forgetting work without a session', () => {
  for (const path of ['sign-in', 'forgot', 'reset']) assert.equal(isPublicPostPath(`/users/password/${path}`), true);
  assert.equal(isPublicPostPath('/users/password/remove'), false);
});
