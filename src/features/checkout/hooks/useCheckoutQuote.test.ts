import '../../../testing/nativeStub';

import assert from 'node:assert/strict';
import test from 'node:test';

import type { CartMap } from '../../../services/types/cart';
import type { ShippingAddress } from '../types/shippingAddress';
import { shippingAddressKey } from '../utils/shippingRatesRequestKey';
import { buildCheckoutQuoteRequest } from './useCheckoutQuote';
import type { CheckoutShippingOption } from './useCheckoutShippingRates';

const LAGOS: ShippingAddress = {
  name: 'Ada Obi', email: 'ada@x.test', phone: '+2348000000001',
  country: 'Nigeria', state: 'Lagos', city: 'Lagos', streetAddress: '12 Allen Ave', zip: '100281',
};
const line = (productType: string) => ({ orderQuantiy: 1, productData: { _id: 'p1', productType, seller: { _id: 's1' } } }) as CartMap[string];
const chosen: CheckoutShippingOption = {
  id: 's1:Saver', sellerId: 's1', sellerName: 'Shop', label: 'Saver', rate: 5,
  option: { service_id: 'Saver', carrier_name: 'TopShip', rate: 5, quoteToken: 't1' },
};

test('the server is told where the order goes, and nothing else about the buyer', () => {
  const request = buildCheckoutQuoteRequest({ p1: line('Standard') }, [chosen], { deliveryAddress: LAGOS });
  assert.deepEqual(request.shipping, [{ sellerId: 's1', quoteToken: 't1' }]);
  assert.deepEqual(request.deliveryAddress, { country: 'Nigeria', state: 'Lagos', city: 'Lagos', streetAddress: '12 Allen Ave', ZipCode: '100281' });
});

test("the affiliate whose link brought the buyer is sent, next to a coupon", () => {
  const request = buildCheckoutQuoteRequest({ p1: line('Standard') }, [chosen], { couponCode: 'SAVE5', affiliateCode: 'NGOZI' });
  assert.deepEqual([request.couponCode, request.affiliateCode], ['SAVE5', 'NGOZI']);
  assert.equal(buildCheckoutQuoteRequest({ p1: line('Standard') }, [chosen], { affiliateCode: '' }).affiliateCode, undefined);
});

test("a guest's email is sent, for the coupon limit per customer", () => {
  const buyer = (email?: string) => buildCheckoutQuoteRequest({ p1: line('Standard') }, [chosen], { country: 'Nigeria', email }).buyer.email;
  assert.deepEqual([buyer(' ada@x.test '), buyer(''), buyer()], ['ada@x.test', undefined, undefined]);
});

test('no address is sent when nothing is delivered', () => {
  for (const type of ['Downloadable', 'Service']) {
    const { shipping, deliveryAddress } = buildCheckoutQuoteRequest({ p1: line(type) }, [chosen], { deliveryAddress: LAGOS });
    assert.deepEqual([shipping, deliveryAddress], [[], undefined], type);
  }
  assert.equal(buildCheckoutQuoteRequest({ p1: line('Standard') }, [chosen], {}).deliveryAddress, undefined);
});

test('a saved delivery price belongs to one address: any other part needs new prices', () => {
  const key = shippingAddressKey(LAGOS);
  assert.equal(shippingAddressKey({ ...LAGOS, city: ' LAGOS ', name: 'Chi', phone: '1' }), key, 'who receives it does not matter');
  for (const change of [{ country: 'Ghana' }, { state: 'Kano' }, { city: 'Ikeja' }, { zip: '1' }, { streetAddress: '13 Allen Ave' }]) {
    assert.notEqual(shippingAddressKey({ ...LAGOS, ...change }), key, Object.keys(change)[0]);
  }
});
