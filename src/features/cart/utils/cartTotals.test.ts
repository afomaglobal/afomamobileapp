import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { CartMap } from '../../../services/types/cart';
import { calculateCartTotals } from './cartTotals';
import { couponDiscountCad, couponDiscountLabel } from './couponDiscount';

// Same figures as web (tests/cartServiceFee.test.js).
it('service fee is 3% of items and shipping, with no fixed part', () => {
  const naira = calculateCartTotals({ subtotalCad: 70, shippingCad: 5, currencyRate: 1000, currency: 'NGN' });
  assert.deepEqual([naira.displayServiceCharge, naira.displayTotal], [2250, 77250]);
  const cad = calculateCartTotals({ subtotalCad: 10, shippingCad: 0 });
  assert.deepEqual([cad.displayServiceCharge, cad.displayTotal], [0.3, 10.3]);
});

// The figures of staging order AM261226-0001: 5% off CAD 20.56, delivery CAD 12.33.
it('a coupon comes off the items, and the service fee is on what is left', () => {
  const line = (totalAmount: number, userId: string) => ({ totalAmount, orderQuantiy: 1, productData: { seller: { userId } } });
  const cart = { a: line(20.56, 'u1') } as unknown as CartMap;
  const five = { couponCode: 'AFTEST5', couponType: 'percentage', discountAmount: 5, createdBy: { _id: 'af', userRole: 'affiliate' } };
  const totals = calculateCartTotals({ subtotalCad: 20.56, shippingCad: 12.33, discountCad: couponDiscountCad(cart, five) });
  assert.deepEqual([totals.displayDiscount, totals.displayServiceCharge, totals.displayTotal], [1.03, 0.96, 32.82]);

  const two = { a: line(20, 'u1'), b: line(10, 'u2') } as unknown as CartMap;
  const by = (coupon: object) => couponDiscountCad(two, coupon);
  assert.equal(by({ ...five, createdBy: { _id: 'u2', userRole: 'seller' } }), 0.5);
  assert.equal(by({ couponType: 'fixed', discountAmount: 3 }), 3);
  assert.equal(by({ couponType: 'fixed', discountAmount: 50 }), 30);
  assert.equal(couponDiscountCad(two, null), 0);
  assert.deepEqual(
    [couponDiscountLabel(five), couponDiscountLabel({ couponCode: 'TWO', couponType: 'fixed', discountAmount: 2 }), couponDiscountLabel(null)],
    ['Discount (AFTEST5, 5% off)', 'Discount (TWO)', 'Discount'],
  );
});
