import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ApiError } from '../../../services/api/errors';
import { needsEmailCodes, refusedMailbox } from './emailChange';

test('the sheet opens only when the server asks for the codes', () => {
  assert.equal(needsEmailCodes(new ApiError('Confirm it', 403, { code: 'EMAIL_CODE_NEEDED' })), true);
  assert.equal(needsEmailCodes(new ApiError('This email is already in use', 403, {})), false);
  assert.equal(needsEmailCodes(new ApiError('Offline')), false);
  assert.equal(needsEmailCodes(new Error('EMAIL_CODE_NEEDED')), false);
});

test('a refused code names its mailbox', () => {
  const refused = (mailbox: unknown) => new ApiError('Wrong', 400, { code: 'EMAIL_CODE_WRONG', mailbox });
  assert.equal(refusedMailbox(refused('current')), 'current');
  assert.equal(refusedMailbox(refused('new')), 'new');
  assert.equal(refusedMailbox(refused(undefined)), null);
  assert.equal(refusedMailbox(new ApiError('Busy', 503, { mailbox: 'new' })), null);
  assert.equal(refusedMailbox(null), null);
});
