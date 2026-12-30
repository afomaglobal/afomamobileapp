/** Delivery prices the app keeps: for 30 minutes, also when the cart screen is opened again in between. */
import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { SellerShippingOptionsGroup } from '../hooks/useCheckoutShippingRates';
import {
  clearCachedShippingRates,
  getCachedShippingRates,
  setCachedShippingRates,
  shippingRatesAreFresh,
  SHIPPING_RATES_MS,
} from './shippingRatesCache';

const groups = (pricedAt?: number) =>
  [
    { sellerId: 's1', sellerName: 'Ada', options: [{ id: 'a', rate: 5, option: { service_id: 'a', pricedAt } }] },
  ] as unknown as SellerShippingOptionsGroup[];

it('prices count for 30 minutes; without a time they do not count', () => {
  assert.equal(shippingRatesAreFresh(groups(1000), 1000 + SHIPPING_RATES_MS - 1), true);
  assert.equal(shippingRatesAreFresh(groups(1000), 1000 + SHIPPING_RATES_MS), false);
  assert.equal(shippingRatesAreFresh(groups()), false);
});

it('saving old prices again does not make them new', () => {
  clearCachedShippingRates();
  setCachedShippingRates('k', groups(Date.now()), { s1: 'a' });
  assert.deepEqual(getCachedShippingRates('k')?.selectedOptionBySeller, { s1: 'a' });
  setCachedShippingRates('k', groups(Date.now() - SHIPPING_RATES_MS), { s1: 'a' });
  assert.equal(getCachedShippingRates('k'), null);
});
