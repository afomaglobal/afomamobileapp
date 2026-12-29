import assert from 'node:assert/strict';
import { test } from 'node:test';

import { passkeyProblem } from './passkeyProblem';

test('Closing the sheet is no error, on iPhone and Android', () => {
  assert.equal(passkeyProblem({ code: 'ERR_USER_CANCELLED', message: 'The operation couldn’t be completed.' }), 'closed');
  assert.equal(passkeyProblem({ code: 'Passkey Get', message: 'UserCancelled' }), 'closed');
});

test('No passkey on the phone, one that is there already, and anything else', () => {
  assert.equal(passkeyProblem({ code: 'Passkey Get', message: 'NoCredentials' }), 'none');
  assert.equal(passkeyProblem({ code: 'Passkey Create', message: 'DomError: InvalidStateError - exists' }), 'known');
  assert.equal(passkeyProblem({ code: 'Passkey Create', message: 'NotConfigured' }), 'other');
  assert.equal(passkeyProblem(undefined), 'other');
});

test('One that is there already, as iPhone and the server say it', () => {
  const iphone = {
    code: 'ERR_UNKNOWN',
    message: 'The operation couldn’t be completed. (com.apple.AuthenticationServices.AuthorizationError error 1006.)',
  };
  assert.equal(passkeyProblem(iphone), 'known');
  assert.equal(passkeyProblem({ ...iphone, message: iphone.message.replace('1006', '1004') }), 'other');
  assert.equal(passkeyProblem({ message: 'This passkey was added before.', data: { status: 'PASSKEY_KNOWN' } }), 'known');
  assert.equal(passkeyProblem({ message: 'Wrong code', data: { status: 'PASSKEY_CODE' } }), 'other');
});
