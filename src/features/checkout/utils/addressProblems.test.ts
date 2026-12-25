import assert from 'node:assert/strict';
import test from 'node:test';

import { addressProblemsText } from './addressProblems';

test('names the fields to check, in the order of the form', () => {
  assert.equal(addressProblemsText({ phone: 'Required', city: 'Required' }), 'Please check: city, phone number.');
  assert.equal(addressProblemsText({ zip: 'Required' }), 'Please check: postal code.');
});

test('says nothing when every field is fine', () => {
  assert.equal(addressProblemsText({}), '');
  assert.equal(addressProblemsText({ city: undefined }), '');
  assert.equal(addressProblemsText(undefined), '');
});
