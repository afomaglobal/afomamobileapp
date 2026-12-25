import assert from 'node:assert/strict';
import Module from 'node:module';
import { beforeEach, describe, it } from 'node:test';

// In-memory AsyncStorage so the real storage modules run unchanged.
const memory = new Map<string, string>();
const fakeAsyncStorage = {
  getItem: async (key: string) => memory.get(key) ?? null,
  setItem: async (key: string, value: string) => void memory.set(key, value),
  removeItem: async (key: string) => void memory.delete(key),
};
const moduleLoader = Module as unknown as {
  _load: (request: string, ...rest: unknown[]) => unknown;
};
const originalLoad = moduleLoader._load;
moduleLoader._load = function (request: string, ...rest: unknown[]) {
  return request === '@react-native-async-storage/async-storage'
    ? { __esModule: true, default: fakeAsyncStorage }
    : originalLoad.call(this, request, ...rest);
};

const {
  clearSelectedDeliveryAddress,
  loadSelectedDeliveryAddress,
  saveSelectedDeliveryAddress,
} = require('./selectedDeliveryAddressStorage');
const { loadAddressPhones, removeAddressPhone, saveAddressPhone } = require('./addressPhoneStorage');
const { applyLocalAddressPhones, formValuesToSavedAddress } = require('../../features/checkout/utils/deliveryAddressUtils');
const { validateSavedAddressForm } = require('../../features/checkout/utils/deliveryAddressDisplay');
const { deliveryAddressToFormValues } = require('../../features/checkout/types/deliveryAddress');

const home = { _id: 'a1', streetAddress: '1 Home St', city: 'Lagos' };
const office = { _id: 'b1', streetAddress: '9 Work Rd', city: 'Abuja' };

beforeEach(() => memory.clear());

describe('selected delivery address', () => {
  it('is never shown to another account on the same phone', async () => {
    await saveSelectedDeliveryAddress('user-A', home);

    assert.deepEqual(await loadSelectedDeliveryAddress('user-A'), home);
    assert.equal(await loadSelectedDeliveryAddress('user-B'), null);
    assert.equal(await loadSelectedDeliveryAddress(undefined), null);
  });

  it('keeps one address per account', async () => {
    await saveSelectedDeliveryAddress('user-A', home);
    await saveSelectedDeliveryAddress('user-B', office);

    assert.deepEqual(await loadSelectedDeliveryAddress('user-A'), home);
    assert.deepEqual(await loadSelectedDeliveryAddress('user-B'), office);

    await clearSelectedDeliveryAddress('user-A');
    assert.equal(await loadSelectedDeliveryAddress('user-A'), null);
    assert.deepEqual(await loadSelectedDeliveryAddress('user-B'), office);
  });

  it('discards the old shared address instead of handing it to whoever signs in next', async () => {
    memory.set('afoma.selectedDeliveryAddress', JSON.stringify(home));

    assert.equal(await loadSelectedDeliveryAddress('user-B'), null);
    assert.equal(memory.has('afoma.selectedDeliveryAddress'), false);
  });

  it('does not save without an account', async () => {
    await saveSelectedDeliveryAddress(undefined, home);
    assert.equal(memory.size, 0);
  });
});

describe('address phone numbers', () => {
  it('are kept per account and per address', async () => {
    await saveAddressPhone('user-A', 'a1', ' +234 801 234 5678 ');
    await saveAddressPhone('user-A', 'b1', '0809 999 9999');
    await saveAddressPhone('user-B', 'a1', '0700 000 0000');

    assert.deepEqual(await loadAddressPhones('user-A'), { a1: '+234 801 234 5678', b1: '0809 999 9999' });
    assert.deepEqual(await loadAddressPhones('user-B'), { a1: '0700 000 0000' });

    await removeAddressPhone('user-A', 'a1');
    assert.deepEqual(await loadAddressPhones('user-A'), { b1: '0809 999 9999' });
    assert.deepEqual(await loadAddressPhones('user-B'), { a1: '0700 000 0000' });
  });

  it('fill in addresses that have none, without overriding a phone from the server', () => {
    const list = applyLocalAddressPhones(
      [{ ...home, id: 1 }, { ...office, id: 2, phone: '0801 111 1111' }, { _id: 'c1', id: 3 }],
      { a1: '0802 222 2222', b1: '0803 333 3333' },
    );

    assert.equal(list[0].phone, '0802 222 2222');
    assert.equal(list[1].phone, '0801 111 1111');
    assert.equal(list[2].phone, undefined);
  });
});

describe('address form phone', () => {
  const valid = {
    firstName: 'A', lastName: 'B', streetAddress: 's', city: 'c', state: 'st', zip: '1', country: 'NG',
  };

  it('is required and must look like a phone number', () => {
    assert.equal(validateSavedAddressForm({ ...valid, phone: '' }).phone, 'Required');
    assert.equal(validateSavedAddressForm({ ...valid, phone: '12ab' }).phone, "This phone number isn't valid. Check the number and country code.");
    assert.equal(validateSavedAddressForm({ ...valid, phone: '+234 801 234 5678' }).phone, undefined);
  });

  it('defaults older addresses to the account phone and keeps their own phone otherwise', () => {
    assert.equal(deliveryAddressToFormValues({ ...home, id: 1 }, '0800 000 0000').phone, '0800 000 0000');
    assert.equal(
      deliveryAddressToFormValues({ ...home, id: 1, phone: '0801 111 1111' }, '0800 000 0000').phone,
      '0801 111 1111',
    );
  });

  it('is sent with the saved address', () => {
    const saved = formValuesToSavedAddress({ ...deliveryAddressToFormValues(null), phone: ' 0801 111 1111 ' });
    assert.equal(saved.phone, '0801 111 1111');
    assert.equal(saved.moNumber, '0801 111 1111');
  });
});
