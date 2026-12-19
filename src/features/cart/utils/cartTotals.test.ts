import assert from 'node:assert/strict';
import { it } from 'node:test';

import { calculateCartTotals } from './cartTotals';

// Same figures as web (tests/cartServiceFee.test.js).
it('service fee is 3% of items and shipping, with no fixed part', () => {
  const naira = calculateCartTotals({ subtotalCad: 70, shippingCad: 5, currencyRate: 1000, currency: 'NGN' });
  assert.deepEqual([naira.displayServiceCharge, naira.displayTotal], [2250, 77250]);
  const cad = calculateCartTotals({ subtotalCad: 10, shippingCad: 0 });
  assert.deepEqual([cad.displayServiceCharge, cad.displayTotal], [0.3, 10.3]);
});
