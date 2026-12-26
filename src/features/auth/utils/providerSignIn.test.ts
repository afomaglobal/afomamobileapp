import assert from 'node:assert/strict';
import test from 'node:test';

import { isPublicPostPath } from '../../../services/api/publicCatalogPaths';
import type { ProviderAccount } from '../types';
import { googleConfig } from './googleConfig';
import { otherEmail, readProviderAnswer } from './providerAnswer';

test('The Google button is off until the client IDs for this phone are set', () => {
  const ids = (googleWebClientId: string, googleIosClientId = '') => ({ googleWebClientId, googleIosClientId });
  assert.equal(googleConfig('android', ids('')), null);
  assert.deepEqual(googleConfig('android', ids(' web ')), { webClientId: 'web' });
  assert.equal(googleConfig('ios', ids('web')), null, 'iOS stays off with only the web ID');
  assert.equal(googleConfig('ios', ids('', 'ios')), null);
  assert.deepEqual(googleConfig('ios', ids('web', 'ios')), { webClientId: 'web', iosClientId: 'ios' });
  assert.equal(googleConfig('web', ids('web', 'ios')), null);
});

const google: ProviderAccount = { provider: 'Google', credential: 'g' };
const apple: ProviderAccount = { provider: 'Apple', credential: 'a', code: 'c', name: { firstName: 'Ada', lastName: 'Obi' } };

test("Every answer of the server leads somewhere, and an unknown one shows the server's message", () => {
  const user = { accessToken: 't' };
  const profile = { email: 'ada@gmail.com', firstName: 'Ada', lastName: 'Obi' };
  assert.deepEqual(readProviderAnswer(google, { success: true, user }), { kind: 'signedIn', user });
  assert.deepEqual(readProviderAnswer(google, { success: false, status: 'GOOGLE_NEW_USER', profile }), {
    kind: 'newUser', account: { ...google, ...profile, hidden: false },
  });
  assert.deepEqual(
    readProviderAnswer(google, { success: false, status: 'GOOGLE_CONFIRM_EMAIL', email: 'a@x.test', otpToken: 'o' }),
    { kind: 'confirmEmail', email: 'a@x.test', otpToken: 'o', account: google },
  );
  assert.throws(() => readProviderAnswer(google, { success: false, message: 'Contact support.' }), /Contact support/);
  assert.throws(() => readProviderAnswer(apple, { success: true }), /Apple sign-in didn't work/);
});

test("Apple: the name comes from the phone, and the server's longer-lasting token is used from then on", () => {
  const profile = { email: 'x@privaterelay.appleid.com', firstName: '', lastName: '', hidden: true };
  assert.deepEqual(readProviderAnswer(apple, { success: false, status: 'APPLE_NEW_USER', credential: 'ticket', profile }), {
    kind: 'newUser',
    account: { provider: 'Apple', credential: 'ticket', email: profile.email, firstName: 'Ada', lastName: 'Obi', hidden: true },
  });
  const confirm = { success: false, status: 'APPLE_CONFIRM_EMAIL', credential: 'ticket', email: 'a@x.test', otpToken: 'o' };
  assert.deepEqual(readProviderAnswer(apple, confirm), {
    kind: 'confirmEmail', email: 'a@x.test', otpToken: 'o', account: { provider: 'Apple', credential: 'ticket' },
  });
});

test('An account made with another email is connected by that email', () => {
  assert.equal(otherEmail({ email: 'ada@gmail.com' }, ' Ada@Gmail.com '), undefined);
  assert.equal(otherEmail({ email: 'x@privaterelay.appleid.com' }, ' Ada@x.test'), 'ada@x.test');
});

test('The requests work before there is a session', () => {
  assert.equal(isPublicPostPath('/users/google'), true);
  assert.equal(isPublicPostPath('/users/apple'), true);
});
