import assert from 'node:assert/strict';
import test from 'node:test';

import { createEmptyRegistrationFormValues } from '../types/registration';
import { validateRegistrationForm } from './registrationValidation';

const empty = createEmptyRegistrationFormValues();
const missing = (type: 'buyer' | 'seller' | 'affiliate') => Object.keys(validateRegistrationForm(empty, type)).sort();

test('Required at sign-up: affiliates and sellers give their country, affiliates also that they are 18; nobody a phone number', () => {
  assert.deepEqual(missing('affiliate'), ['adult', 'agree', 'country', 'email', 'firstName', 'lastName']);
  assert.deepEqual(missing('seller'), ['agree', 'country', 'email', 'firstName', 'lastName']);
  assert.deepEqual(missing('buyer'), ['agree', 'email', 'firstName', 'lastName']);
});

test('A complete affiliate form passes', () => {
  const values = { ...empty, firstName: 'Ngozi', lastName: 'Eze', email: 'ngozi@x.test', country: 'Nigeria', adult: true, agree: true };
  assert.deepEqual(validateRegistrationForm(values, 'affiliate'), {});
});

test('A seller needs no affiliate code; the server checks one that is given', () => {
  const values = { ...empty, firstName: 'Ngozi', lastName: 'Eze', email: 'ngozi@x.test', country: 'Nigeria', agree: true };
  for (const affiliateCode of ['', 'NGOZI']) assert.deepEqual(validateRegistrationForm({ ...values, affiliateCode }, 'seller'), {});
});
