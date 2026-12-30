import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';

import { rateLimitRetryDelayMs } from './rateLimitRetry';

const tooMany = (headers: Record<string, string>) =>
  new AxiosError('429', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 429,
    data: { code: 'TOO_MANY_TRIES' },
    headers: new AxiosHeaders(headers),
  } as unknown as AxiosResponse);

test('a page load waits the seconds the server asks for, then tries once more', () => {
  assert.equal(rateLimitRetryDelayMs(tooMany({ 'ratelimit-reset': '2' }), 'get'), 2000);
  assert.equal(rateLimitRetryDelayMs(tooMany({ 'retry-after': '1' }), 'GET'), 1000);
  assert.equal(rateLimitRetryDelayMs(tooMany({}), undefined), 1000);
});

test('a long wait is shown to the customer instead', () => {
  assert.equal(rateLimitRetryDelayMs(tooMany({ 'ratelimit-reset': '40' }), 'get'), null);
});

test('orders, payments and other changes are never sent twice', () => {
  for (const method of ['post', 'put', 'delete', 'patch']) {
    assert.equal(rateLimitRetryDelayMs(tooMany({ 'ratelimit-reset': '1' }), method), null, method);
  }
});

test('other errors are not repeated here', () => {
  const notFound = new AxiosError('404', 'ERR_BAD_REQUEST', undefined, undefined, { status: 404, data: {}, headers: {} } as AxiosResponse);
  assert.equal(rateLimitRetryDelayMs(notFound, 'get'), null);
  assert.equal(rateLimitRetryDelayMs(new Error('offline'), 'get'), null);
});
