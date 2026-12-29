import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { SellerProfile } from '../types/sellerProfile';
import { buildSellerAddressPayload, sellerAddressFormFromProfile } from './sellerSetupForms';
import { isSellerAddressComplete } from './sellerSetupSections';

const profile = (patch: Partial<SellerProfile>) => patch as SellerProfile;

describe('the shop address', () => {
  it('is in Nigeria: the form and the save say so', () => {
    const form = sellerAddressFormFromProfile(profile({ country: 'Ghana', countryCode: 'GH', state: 'Ashanti', streetAddress: '1 Road', city: 'Kumasi' }));
    assert.equal(form.country, 'Nigeria');
    assert.equal(form.countryCode, 'NG');
    assert.equal(form.state, '');
    const payload = buildSellerAddressPayload({ ...form, country: 'Ghana', countryCode: 'GH' });
    assert.equal(payload.country, 'Nigeria');
    assert.equal(payload.countryCode, 'NG');
  });

  it('keeps a Nigerian state', () => {
    const form = sellerAddressFormFromProfile(profile({ country: 'Nigeria', countryCode: 'NG', state: 'Lagos', streetAddress: '1 Road', city: 'Lekki' }));
    assert.equal(form.state, 'Lagos');
    assert.equal(form.stateCode, 'LA');
  });

  it('is complete with a street, a city and a country, as on the website', () => {
    assert.equal(isSellerAddressComplete(profile({ country: 'Nigeria', streetAddress: '1 Road', city: 'Lekki' })), true);
    assert.equal(isSellerAddressComplete(profile({ country: 'Nigeria', streetAddress: '1 Road', city: ' ' })), false);
    assert.equal(isSellerAddressComplete(null), false);
  });
});
