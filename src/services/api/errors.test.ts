import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosError, type AxiosResponse } from 'axios';

import { getErrorMessage, toApiError } from './errors';

test('after too many tries the customer is told how long to wait, on every screen', () => {
  const message = 'Too many tries. Please wait 40 seconds, then try again.';
  const response = { status: 429, data: { code: 'TOO_MANY_TRIES', message, error: message } } as AxiosResponse;
  const error = new AxiosError('Request failed with status code 429', 'ERR_BAD_REQUEST', undefined, undefined, response);
  // The fallbacks of delivery prices, sign-in, guest code and promo code.
  for (const fallback of ['Failed to load shipping rates', 'Invalid OTP', 'Failed to verify code', 'Failed to apply promo code']) {
    assert.equal(getErrorMessage(toApiError(error, fallback), fallback), message);
  }
});
