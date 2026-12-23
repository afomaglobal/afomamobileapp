import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { CartMap } from '../../../services/types/cart';
import type { CheckoutShippingOption } from '../../checkout/hooks/useCheckoutShippingRates';
import { applyShippingSelectionsToCart } from './applyShippingToCart';

const cart: CartMap = {
  p1: { orderQuantiy: 1, productData: { _id: 'p1', productType: 'Standard', seller: { _id: 's1' } } } as CartMap[string],
};
const apply = (to: CartMap, quoteToken: string) => {
  const option = { service_id: 'Saver', carrier_name: 'TopShip', rate: 5, quoteToken };
  const chosen: CheckoutShippingOption = { id: 's1:Saver', sellerId: 's1', sellerName: 'Shop', option, label: 'Saver', rate: 5 };
  return applyShippingSelectionsToCart(to, [chosen], [{ sellerId: 's1', sellerName: 'Shop', options: [chosen] }]);
};

// The delivery token is only good for the address it was priced for, so the old one can't stay.
it('new delivery options are saved also when the price is the same', () => {
  const first = apply(cart, 'lagos');
  const second = apply(first, 'kano');
  assert.equal((second.p1.shippingOptions?.[0] as { quoteToken?: string }).quoteToken, 'kano');
  assert.equal(apply(second, 'kano'), second, 'nothing new: the same cart, so screens do not update again');
});
