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
