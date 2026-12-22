import assert from 'node:assert/strict';
import test from 'node:test';

import { missesHouseNumber, pickGeoFields, setAddressField, setAddressRegion, type GeoFields } from './geoFields';

interface Form extends GeoFields {
  streetAddress: string;
  city: string;
  state: string;
  country: string;
  zip: string;
}
const picked: Form = {
  streetAddress: '44 Allen Avenue', city: 'Ikeja', state: 'Lagos', country: 'Nigeria', zip: '',
  latitude: 6.6, longitude: 3.35, googlePlaceId: 'p',
};
const KEPT = { latitude: 6.6, longitude: 3.35, googlePlaceId: 'p' };
const NONE = { latitude: null, longitude: null, googlePlaceId: '' };

/** Types text at a position key by key, as the form does. */
function type(form: Form, text: string, position = 0): Form {
  return [...text].reduce((current, letter, i) => {
    const s = current.streetAddress;
    return setAddressField(current, 'streetAddress', s.slice(0, position + i) + letter + s.slice(position + i));
  }, form);
}

test('typing a flat number in front, or a landmark behind, ends with the same point', () => {
  assert.deepEqual(pickGeoFields(type(picked, 'Flat 2, ')), KEPT);
  assert.deepEqual(pickGeoFields(type(picked, ', opposite the bank', picked.streetAddress.length)), KEPT);
});

test('another number, street, city or state drops it; undoing brings it back; a postcode changes nothing', () => {
  const moved = setAddressField(picked, 'streetAddress', '144 Allen Avenue');
  assert.deepEqual(pickGeoFields(moved), NONE);
  assert.deepEqual(pickGeoFields(setAddressField(moved, 'streetAddress', '44 Allen Avenue')), KEPT);
  assert.deepEqual(pickGeoFields(setAddressField(picked, 'city', 'Lekki')), NONE);
  assert.deepEqual(pickGeoFields(setAddressField(picked, 'state', 'Ogun')), NONE);
  assert.deepEqual(pickGeoFields(setAddressField(picked, 'zip', '100001')), KEPT);
});

test('filling in what Google left out keeps it', () => {
  assert.deepEqual(pickGeoFields(setAddressField({ ...picked, city: '' }, 'city', 'Ikeja')), KEPT);
  const area = { ...picked, streetAddress: '', googlePlaceId: '' };
  assert.equal(type(area, '44 Allen Avenue').latitude, 6.6);
});

test('typed by hand: no point, and what is remembered while editing is never sent', () => {
  const typed = type({ ...picked, ...NONE, streetAddress: '' }, '34 Anjorin Street');
  assert.equal(typed.streetAddress, '34 Anjorin Street');
  assert.deepEqual(pickGeoFields(typed), NONE);
  assert.deepEqual(Object.keys(pickGeoFields(type(picked, 'F'))), Object.keys(NONE));
});

test('another country or state from the picker drops it', () => {
  const region = { country: 'Nigeria', state: 'Ogun', countryCode: 'NG', stateCode: 'OG' };
  assert.deepEqual(pickGeoFields(setAddressRegion(picked, region)), NONE);
});

test('asks for the house number only when there is none', () => {
  assert.ok(missesHouseNumber('Anjorin Street'));
  assert.ok(!missesHouseNumber('34 Anjorin Street'));
  assert.ok(!missesHouseNumber(''));
});
