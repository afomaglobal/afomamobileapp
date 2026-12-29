import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { savedRateForCurrency } from './sellerShippingMappers';

describe('the conversion rate saved with the shipping prices', () => {
  it('is the saved one while the currency stays the same', () => {
    assert.equal(savedRateForCurrency('ngn', 'NGN', 0.0009), 0.0009);
    assert.equal(savedRateForCurrency('ngn', 'ngn', '0.0009'), 0.0009);
  });

  it('is fetched again for a new currency or without a saved rate', () => {
    assert.equal(savedRateForCurrency('usd', 'ngn', 0.0009), null);
    assert.equal(savedRateForCurrency('ngn', 'ngn', 0), null);
    assert.equal(savedRateForCurrency('ngn', undefined, undefined), null);
  });
});
