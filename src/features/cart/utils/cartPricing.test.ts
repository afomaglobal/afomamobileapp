import '../../../testing/nativeStub';

import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { UserPricingInfo } from '../../../services/pricing/types';
import type { CartMap } from '../../../services/types/cart';
import { syncCartLinePrices } from './cartPricing';

// Same as web (tests/cartServiceFee.test.js).
it('a cart saved with the coupon already in the price gets its full price back, once', () => {
  const saved = { price: 46.13, finalPrice: '43.82', couponCode: 'AMINA05', couponDiscount: 2.3065, currency: 'NGN', currencyPrice: 50000, seller: { _id: 's', country: 'Nigeria' } };
  const viewers = [{ currency: 'CAD', currencyRate: 1, country: 'Canada' }, { currency: 'NGN', currencyRate: 1000, country: 'Nigeria' }] as UserPricingInfo[];
  for (const viewer of viewers) {
    for (const productType of ['Standard', 'Downloadable', 'Service']) {
      const once = syncCartLinePrices({ a: { orderQuantiy: 1, productData: { ...saved, productType } } } as unknown as CartMap, viewer);
      const twice = syncCartLinePrices(once, viewer);
      const full = viewer.currency === 'NGN' ? 50 : 46.13;
      assert.deepEqual([once.a.totalAmount, twice.a.totalAmount], [full, full], `${productType} ${viewer.currency}`);
      assert.equal(once.a.productData?.couponCode, undefined);
    }
  }
});
