/** The rules behind every phone field and every phone shown: guest, buyer, seller, admin and orders. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getMissingContact } from '../features/cart/utils/missingContact';
import { validateShippingAddress } from '../features/checkout/utils/validateShippingAddress';
import { getAdminCustomerPhone } from '../features/admin/order-management/utils/adminOrderDetailDisplay';
import { validatePickupForm } from '../features/seller/orders/utils/sellerOrderShippingMappers';
import {
  completePhone,
  followCountry,
  formatPhone,
  optionalPhoneError,
  PHONE_ERROR,
  phoneCodeOptions,
  phoneFieldState,
  phoneValue,
  tidyPhone,
  typePhone,
} from './phoneNumber';

const guest = {
  name: 'Ada Obi', email: 'ada@x.test', streetAddress: '12 Allen Ave', city: 'Ketu', state: 'Lagos', zip: '100001',
  country: 'Nigeria', countryCode: 'NG',
};

describe('phone rules', () => {
  it('however it is typed, the same full number', () => {
    for (const typed of ['07040000160', '0704 000 0160', '7040000160', '2347040000160', '+2347040000160', '+23407040000160', '002347040000160']) {
      assert.equal(completePhone(typed, 'NG'), '+2347040000160', typed);
    }
    assert.equal(completePhone('416 555 0123', 'Canada'), '+14165550123');
    assert.equal(completePhone('0701020304', 'CI'), '+2250701020304');
  });

  it('is shown with its country code; an incomplete one as it was saved', () => {
    assert.equal(formatPhone('07040000160', 'Nigeria'), '+234 704 000 0160');
    assert.equal(formatPhone('0704000016(', 'NG'), '0704000016(');
    assert.equal(formatPhone(undefined), '');
  });

  it("an account's old incomplete number may stay, a new one must be complete", () => {
    assert.equal(optionalPhoneError('0704000016(', 'NG', '0704000016('), undefined);
    assert.equal(optionalPhoneError('', 'NG'), undefined);
    assert.equal(optionalPhoneError('+23470400001', 'NG', '0704000016('), PHONE_ERROR);
  });
});

describe('phone field', () => {
  it('the code follows the chosen country until the number is complete', () => {
    const empty = phoneFieldState('', undefined);
    assert.equal(empty.iso2, 'NG');
    assert.equal(followCountry(empty, 'Ghana').iso2, 'GH');
    const typed = followCountry(typePhone('0241234567', 'NG'), 'GH');
    assert.equal(phoneValue(typed), '+233241234567');
    assert.equal(followCountry(typePhone('08031234567', 'NG'), 'CA').iso2, 'NG');
  });

  it('drops brackets, tidies on leaving, reads a pasted full number, and is empty when cleared', () => {
    assert.equal(typePhone('0704000016(', 'NG').typed, '0704000016');
    assert.deepEqual(tidyPhone(typePhone('07040000160', 'NG')), { iso2: 'NG', typed: '704 000 0160' });
    assert.deepEqual(typePhone('+1 416 555 0123', 'NG'), { iso2: 'CA', typed: '416 555 0123' });
    assert.equal(phoneValue({ iso2: 'NG', typed: '' }), '');
    assert.deepEqual(phoneFieldState('08031234567', 'NG'), { iso2: 'NG', typed: '803 123 4567' });
    assert.deepEqual(phoneFieldState('+234', 'NG'), { iso2: 'NG', typed: '' });
  });

  it('lists every country once, with its code', () => {
    const labels = phoneCodeOptions().map((option) => option.label);
    assert.ok(labels.some((label) => label.endsWith('Nigeria (+234)')));
    assert.equal(new Set(phoneCodeOptions().map((option) => option.value)).size, labels.length);
  });
});

describe('where phones are used', () => {
  it('guest: an incomplete number is refused, a local one is accepted', () => {
    assert.equal(validateShippingAddress({ ...guest, phone: '0704000016(' }).errors.phone, PHONE_ERROR);
    assert.ok(validateShippingAddress({ ...guest, phone: '07040000160' }).isValid);
  });

  it('buyer: the cart asks again when the number on file can not be called', () => {
    assert.equal(getMissingContact({ ...guest, phone: '0704000016(' }, true), 'phone');
    assert.equal(getMissingContact({ ...guest, phone: '08031234567' }, true), null);
  });

  it('seller and admin: the order shows the country code', () => {
    const order = { userInfo: { phone: '07040000160', countryCode: 'NG' } } as unknown as Parameters<typeof getAdminCustomerPhone>[0];
    assert.equal(getAdminCustomerPhone(order), '+234 704 000 0160');
  });

  it('seller: a pickup needs a complete contact number', () => {
    const pickup = { pickupDate: '2026-12-28', readyFrom: '09:00', readyUntil: '17:00', pickupLocation: 'Front', contactName: 'Sade' };
    assert.equal(validatePickupForm({ ...pickup, contactPhone: '+23480312' }), PHONE_ERROR);
    assert.equal(validatePickupForm({ ...pickup, contactPhone: '+2348031234567' }), null);
  });
});
