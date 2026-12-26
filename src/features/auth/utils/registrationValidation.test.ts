import assert from 'node:assert/strict';
import test from 'node:test';

import { createEmptyRegistrationFormValues } from '../types/registration';
import { validateRegistrationForm } from './registrationValidation';

const empty = createEmptyRegistrationFormValues();
const missing = (type: 'buyer' | 'seller' | 'affiliate') => Object.keys(validateRegistrationForm(empty, type)).sort();

test('Required at sign-up: affiliates and sellers give their country, affiliates also a WhatsApp number and that they are 18', () => {
  assert.deepEqual(missing('affiliate'), ['adult', 'agree', 'country', 'email', 'firstName', 'lastName', 'phone']);
  assert.deepEqual(missing('seller'), ['agree', 'country', 'email', 'firstName', 'lastName']);
  assert.deepEqual(missing('buyer'), ['agree', 'email', 'firstName', 'lastName']);
});

test('A complete affiliate form passes, with or without how they found us', () => {
  const values = { ...empty, firstName: 'Ngozi', lastName: 'Eze', email: 'ngozi@x.test', country: 'Nigeria', phone: '+2348031234567', adult: true, agree: true };
  assert.deepEqual(validateRegistrationForm(values, 'affiliate'), {});
  assert.deepEqual(Object.keys(validateRegistrationForm({ ...values, phone: '+234803' }, 'affiliate')), ['phone']);
  assert.deepEqual(validateRegistrationForm({ ...values, referralSource: 'google_search' }, 'affiliate'), {});
});

test('A seller needs no affiliate code; the server checks one that is given', () => {
  const values = { ...empty, firstName: 'Ngozi', lastName: 'Eze', email: 'ngozi@x.test', country: 'Nigeria', agree: true };
  for (const affiliateCode of ['', 'NGOZI']) assert.deepEqual(validateRegistrationForm({ ...values, affiliateCode }, 'seller'), {});
});

test('A password is optional, with at least 8 characters', () => {
  const values = { ...empty, firstName: 'Ada', lastName: 'Obi', email: 'ada@x.test', agree: true };
  assert.deepEqual(validateRegistrationForm(values, 'buyer'), {});
  assert.deepEqual(validateRegistrationForm({ ...values, password: 'green river lamp' }, 'buyer'), {});
  assert.deepEqual(Object.keys(validateRegistrationForm({ ...values, password: 'short' }, 'buyer')), ['password']);
});
