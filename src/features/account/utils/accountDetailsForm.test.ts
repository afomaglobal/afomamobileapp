import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  buildAccountSectionRequest,
  emptyAccountDetailsFormValues,
  validateAccountDetailsForm,
  validateAccountSection,
} from './accountDetailsForm';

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

test('a section is saved on its own: only its fields are checked and sent', () => {
  const noName = { ...person, ...address, firstName: '' };
  assert.deepEqual(validateAccountSection('address', noName, person), {});
  assert.deepEqual(validateAccountSection('profile', noName, noName), { firstName: 'Required' });
  assert.deepEqual(validateAccountSection('profile', { ...person, city: 'Ikeja' }, person), {});
  assert.deepEqual(validateAccountSection('address', person, person, 'affiliate'), { country: 'Choose a country' });

  // A buyer who saves an empty address is told what is missing; one they had can be removed.
  assert.deepEqual(Object.keys(validateAccountSection('address', { ...person, country: 'Nigeria' }, person)).sort(), ['city', 'state', 'streetAddress', 'zipCode']);
  assert.deepEqual(validateAccountSection('address', { ...person, country: 'Nigeria' }, { ...person, ...address }), {});

  const profile = buildAccountSectionRequest('profile', { ...person, ...address });
  assert.equal(profile.email, 'ada@example.com');
  assert.ok(!('streetAddress' in profile));
  const saved = buildAccountSectionRequest('address', { ...person, ...address });
  assert.equal(saved.streetAddress, '44 Allen Avenue');
  assert.ok(!('email' in saved) && !('firstName' in saved));
});
