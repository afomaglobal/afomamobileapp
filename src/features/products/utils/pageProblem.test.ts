import assert from 'node:assert/strict';
import test from 'node:test';

import { ApiError } from '../../../services/api/errors';
import { getPageProblemKind, PAGE_PROBLEMS } from './pageProblem';

test('a deleted product is missing; anything else is a temporary problem', () => {
  assert.equal(getPageProblemKind(new ApiError('Product not found', 404)), 'missing');
  assert.equal(getPageProblemKind(new ApiError('Failed', 500)), 'temporary');
  assert.equal(getPageProblemKind(new Error('Network Error')), 'temporary');
});

test('the wording has no error codes', () => {
  for (const problem of Object.values(PAGE_PROBLEMS)) {
    assert.doesNotMatch(Object.values(problem).join(' '), /\d{3}|error|coming soon/i);
  }
});
