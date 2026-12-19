import assert from 'node:assert/strict';
import test from 'node:test';

import { getMissingContact } from './missingContact';

const address = {
  name: 'Ada Obi',
  email: 'ada@x.test',
  phone: '+2348012345678',
  streetAddress: '12 Allen Ave',
  city: 'Ikeja',
  state: 'Lagos',
  zip: '100001',
  country: 'Nigeria',
};

test('address and phone: nothing to ask', () => {
  assert.equal(getMissingContact(address, true), null);
});

test('address without a usable phone: ask for the phone', () => {
  assert.equal(getMissingContact({ ...address, phone: '' }, true), 'phone');
  assert.equal(getMissingContact({ ...address, phone: '123' }, true), 'phone');
});

test('no address: the address form asks for both', () => {
  assert.equal(getMissingContact({ ...address, streetAddress: '', phone: '' }, true), 'address');
  assert.equal(getMissingContact({ ...address, streetAddress: '' }, true), 'address');
});

test('a service needs no address, only a phone', () => {
  const noAddress = { ...address, streetAddress: '', city: '', state: '', zip: '', country: '' };
  assert.equal(getMissingContact({ ...noAddress, phone: '' }, false), 'phone');
  assert.equal(getMissingContact(noAddress, false), null);
});
