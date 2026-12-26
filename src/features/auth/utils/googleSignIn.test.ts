import assert from 'node:assert/strict';
import test from 'node:test';

import { isPublicPostPath } from '../../../services/api/publicCatalogPaths';
import { isGoogleEmail, readGoogleAnswer } from './googleAnswer';
import { googleConfig } from './googleConfig';

test('The Google button is off until the client IDs for this phone are set', () => {
  const ids = (googleWebClientId: string, googleIosClientId = '') => ({ googleWebClientId, googleIosClientId });
  assert.equal(googleConfig('android', ids('')), null);
  assert.deepEqual(googleConfig('android', ids(' web ')), { webClientId: 'web' });
  assert.equal(googleConfig('ios', ids('web')), null, 'iOS stays off with only the web ID');
  assert.equal(googleConfig('ios', ids('', 'ios')), null);
  assert.deepEqual(googleConfig('ios', ids('web', 'ios')), { webClientId: 'web', iosClientId: 'ios' });
  assert.equal(googleConfig('web', ids('web', 'ios')), null);
});

test("Every answer of the server leads somewhere, and an unknown one shows the server's message", () => {
  const user = { accessToken: 't' };
  const profile = { email: 'ada@gmail.com', firstName: 'Ada', lastName: 'Obi' };
  assert.deepEqual(readGoogleAnswer({ success: true, user }), { kind: 'signedIn', user });
  assert.deepEqual(readGoogleAnswer({ success: false, status: 'GOOGLE_NEW_USER', profile }), { kind: 'newUser', profile });
  assert.deepEqual(readGoogleAnswer({ success: false, status: 'GOOGLE_CONFIRM_EMAIL', email: 'a@x.test', otpToken: 'o' }), {
    kind: 'confirmEmail', email: 'a@x.test', otpToken: 'o',
  });
  assert.throws(() => readGoogleAnswer({ success: false, message: 'Contact support.' }), /Contact support/);
  assert.throws(() => readGoogleAnswer({ success: true }), /Google sign-in didn't work/);
});

test('Only an account made with the Google email is signed in after sign-up', () => {
  assert.equal(isGoogleEmail({ email: 'ada@gmail.com' }, ' Ada@Gmail.com '), true);
  assert.equal(isGoogleEmail({ email: 'ada@gmail.com' }, 'other@x.test'), false);
  assert.equal(isGoogleEmail(undefined, 'ada@gmail.com'), false);
});

test('The request works before there is a session', () => {
  assert.equal(isPublicPostPath('/users/google'), true);
});
