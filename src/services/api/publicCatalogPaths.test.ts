import assert from 'node:assert/strict';
import test from 'node:test';

import { isPublicCatalogGetPath } from './publicCatalogPaths';

test('buyer, seller and affiliate terms are read without signing in; other settings are not', () => {
  assert.equal(isPublicCatalogGetPath('/settings/type/buyer-terms-conditions'), true);
  assert.equal(isPublicCatalogGetPath('/settings/type/terms-conditions'), true);
  assert.equal(isPublicCatalogGetPath('/settings/type/affiliate-terms-conditions'), true);
  assert.equal(isPublicCatalogGetPath('/settings/type/affiliate-commission'), false);
});
