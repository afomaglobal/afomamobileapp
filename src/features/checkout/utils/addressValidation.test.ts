/** Every address form needs country, state, city, street and postcode: guest, buyer and seller. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { validateSellerAddressForm } from '../../seller/utils/sellerSetupForms';
import { buildShippingUserInfo } from './buildShippingUserInfo';
import { validateSavedAddressForm } from './deliveryAddressDisplay';
import { validateShippingAddress } from './validateShippingAddress';

const address = { streetAddress: '34 Anjorin Street, Shasha', city: 'Akowonjo', state: 'Lagos', country: 'Nigeria', countryCode: 'NG', stateCode: 'LA' };
const guest = { ...address, name: 'Ada Obi', email: 'ada@x.test', phone: '+2348012345678', zip: '100001' };
const saved = { ...address, firstName: 'Ada', lastName: 'Obi', phone: '+2348012345678', zip: '100001' };
const seller = { ...address, ZipCode: '100001' } as Parameters<typeof validateSellerAddressForm>[0];

test('typed by hand, without a Google place: accepted everywhere', () => {
  assert.equal(validateShippingAddress(guest).isValid, true);
  assert.deepEqual(validateSavedAddressForm(saved), {});
  assert.deepEqual(validateSellerAddressForm(seller), {});
});

test('each missing part is asked for, in every form', () => {
  for (const field of ['streetAddress', 'city', 'state', 'country'] as const) {
    assert.ok(validateShippingAddress({ ...guest, [field]: ' ' }).errors[field], `guest ${field}`);
    assert.ok(validateSavedAddressForm({ ...saved, [field]: ' ' })[field], `buyer ${field}`);
    assert.ok(validateSellerAddressForm({ ...seller, [field]: ' ' })[field], `seller ${field}`);
  }
  assert.ok(validateShippingAddress({ ...guest, zip: '' }).errors.zip);
  assert.ok(validateSavedAddressForm({ ...saved, zip: '' }).zip);
  assert.ok(validateSellerAddressForm({ ...seller, ZipCode: '' }).ZipCode);
});

test('the server gets the typed address, and never half a map point', () => {
  const info = buildShippingUserInfo({ ...guest, latitude: null, longitude: null, googlePlaceId: '' });
  assert.equal(info.streetAddress, address.streetAddress);
  assert.equal(info.ZipCode, '100001');
  assert.equal('latitude' in info, false);
});
