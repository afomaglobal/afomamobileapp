import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { birthDateForInput, birthDateToSave } from './birthDate';

const zone = process.env.TZ;
before(() => {
  process.env.TZ = 'Africa/Lagos';
});
after(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

test('a birthday saved on the website is the same day in the app', () => {
  assert.equal(birthDateForInput('2000-05-09T23:00:00.000Z'), '2000-05-10');
  assert.equal(birthDateToSave('2000-05-10'), '2000-05-09T23:00:00.000Z');
});

test('saving again does not move it; one the app saved before still shows right', () => {
  assert.equal(birthDateForInput(birthDateToSave('2000-01-01')), '2000-01-01');
  assert.equal(birthDateForInput('2000-05-10T00:00:00.000Z'), '2000-05-10');
});

test('empty or broken', () => {
  assert.equal(birthDateForInput(undefined), '');
  assert.equal(birthDateForInput('nonsense'), '');
  assert.equal(birthDateToSave(' '), null);
});
