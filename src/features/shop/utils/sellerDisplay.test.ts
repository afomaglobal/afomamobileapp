import assert from 'node:assert/strict';
import { it } from 'node:test';
import { getShopNameDetails } from './sellerDisplay';

it('under the shop name: address and followers, or whichever it has', () => {
  const seller = { city: 'Lagos', state: 'Lagos State', country: 'Nigeria' };
  assert.equal(getShopNameDetails(seller, 1250), 'Lagos, Lagos State, Nigeria · 1,250 followers');
  assert.equal(getShopNameDetails(seller, null), 'Lagos, Lagos State, Nigeria');
  assert.equal(getShopNameDetails({ country: 'Nigeria' }), 'Nigeria');
  assert.equal(getShopNameDetails({}, 12), '12 followers');
  assert.equal(getShopNameDetails({}, null), '');
});
