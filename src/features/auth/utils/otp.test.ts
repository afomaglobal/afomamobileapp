import assert from 'node:assert/strict';
import { it } from 'node:test';

import { VERIFIED_MS } from '../../../constants/auth';
import { ApiError, toApiError } from '../../../services/api/errors';
import { completeAuthAfterTick } from './authNavigation';
import { isCompleteOtp, isWrongCode, sanitizeOtpInput } from './otp';

it('a pasted code fills the boxes however it was copied', () => {
  assert.equal(sanitizeOtpInput('482 915'), '482915');
  assert.equal(sanitizeOtpInput('Code: 482-915.'), '482915');
  assert.equal(isCompleteOtp('48291'), false);
});

it('only a refused code is emptied; after a lost connection or a wait it can be sent again', () => {
  assert.equal(isWrongCode(new ApiError('Invalid OTP', 400)), true);
  assert.equal(isWrongCode(new ApiError('Too many tries', 429)), false);
  assert.equal(isWrongCode(new ApiError('Server error', 500)), false);
  assert.equal(isWrongCode(toApiError(new Error('Network Error'))), false);
});

it('after the tick sign-in closes, unless they already left it', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const [name, closes] of [['Auth', 1], ['Shopping', 0]] as const) {
    let closed = 0;
    let current = 'Auth';
    const root = { getParent: () => undefined, navigate() {}, canGoBack: () => true, goBack: () => (closed += 1), getState: () => ({ index: 0, routes: [{ name: current }] }) };
    completeAuthAfterTick({ ...root, getParent: () => root } as never);
    current = name;
    t.mock.timers.tick(VERIFIED_MS - 1);
    assert.equal(closed, 0, 'the tick is still showing');
    t.mock.timers.tick(1);
    assert.equal(closed, closes, name);
  }
});
