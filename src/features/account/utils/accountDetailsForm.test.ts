import assert from 'node:assert/strict';
import { test } from 'node:test';

import { emptyAccountDetailsFormValues, validateAccountDetailsForm } from './accountDetailsForm';

const person = { ...emptyAccountDetailsFormValues(), firstName: 'Ada', lastName: 'Obi', email: 'ada@example.com' };
const address = { country: 'Nigeria', countryCode: 'NG', state: 'Lagos', city: 'Ikeja', streetAddress: '44 Allen Avenue', zipCode: '100001' };

test('no address, or only the country from sign-up, can be saved', () => {
  assert.deepEqual(validateAccountDetailsForm(person), {});
  assert.deepEqual(validateAccountDetailsForm({ ...person, country: 'Nigeria' }), {});
});

test('a buyer who adds an address gives all of it', () => {
  assert.deepEqual(validateAccountDetailsForm({ ...person, ...address }, person), {});
  assert.deepEqual(Object.keys(validateAccountDetailsForm({ ...person, city: 'Ikeja' }, person)).sort(), ['country', 'state', 'streetAddress', 'zipCode']);
  assert.deepEqual(validateAccountDetailsForm({ ...person, ...address, zipCode: '  ' }, { ...person, ...address }), { zipCode: 'Enter your postcode' });
});

test('an older incomplete address does not block other changes, and can be removed', () => {
  const saved = { ...person, ...address, zipCode: '' };
  assert.deepEqual(validateAccountDetailsForm({ ...saved, firstName: 'Ngozi' }, saved), {});
  assert.deepEqual(validateAccountDetailsForm({ ...person, country: 'Nigeria' }, saved), {});
});

test("an affiliate's address stays optional", () => {
  assert.deepEqual(validateAccountDetailsForm({ ...person, city: 'Ikeja' }, person, 'affiliate'), {});
});
