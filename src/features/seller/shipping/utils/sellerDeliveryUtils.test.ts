import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_AFOMA_STANDARD,
  addRange,
  afomaBandLabel,
  afomaFee,
  describeAfomaBands,
  describeAfomaWeight,
  domesticSteps,
  finalizeDomesticOptions,
  groupThousands,
  methodsFor,
  pickupFromProfile,
  rangeLabel,
  sellerDeliverySummary,
  setNoLimit,
  validateDomesticStep,
} from './sellerDeliveryUtils';
import type { SellerDeliveryOptions } from '../types/sellerShipping';

describe('pickup at the shop address', () => {
  const shop = { streetAddress: '1 Marina Road', city: 'Lekki', state: 'Lagos', stateCode: 'LA', countryCode: 'NG' };
  it('starts from the shop point, or the middle of the city found for it', () => {
    const exact = pickupFromProfile({ ...shop, latitude: 6.4, longitude: 3.4, googlePlaceId: 'p' });
    assert.deepEqual(exact, { fromShop: true, address: '1 Marina Road, Lekki, Lagos', latitude: 6.4, longitude: 3.4, placeId: 'p', countryCode: 'NG', stateCode: 'LA' });
    assert.equal(pickupFromProfile({ ...shop, latitude: null, longitude: null }), null);
    const area = pickupFromProfile({ ...shop, latitude: null }, { latitude: 6.5, longitude: 3.5, locationAccuracy: 'approximate' });
    assert.deepEqual([area?.latitude, area?.locationAccuracy, area?.fromShop], [6.5, 'approximate', true]);
  });
});

describe('AFOMA prices: one set of distance bands + heavier orders', () => {
  const std = DEFAULT_AFOMA_STANDARD;
  it('prices by band, with the last band open-ended (same as the backend examples)', () => {
    assert.equal(afomaFee(std, 8, 0.5), 1500);
    assert.equal(afomaFee(std, 10, 1), 1500);
    assert.equal(afomaFee(std, 25, 1.5), 3000 + 5 * 50);
    assert.equal(afomaFee(std, 761, 1), 10000);
    assert.equal(afomaFee(std, 761, 3), 10000 + 20 * 50);
    assert.ok(Number.isNaN(afomaFee({ bands: [{ max_km: 10, price: 1 }], included_weight_kg: 1, extra_weight_fee: 0 }, 11, 1)));
  });
  it('describes bands and weight in plain words', () => {
    assert.deepEqual(
      std.bands.map((_, i) => afomaBandLabel(std.bands, i)),
      ['0–10 km', '10–50 km', '50–200 km', 'Over 200 km'],
    );
    assert.equal(describeAfomaBands(std), '₦1,500 up to 10 km … ₦10,000 over 200 km');
    assert.equal(describeAfomaWeight(std), 'Price covers orders up to 1 kg, then ₦50 for every extra 0.1 kg');
  });
});

describe('Seller delivery coverage', () => {
  const own: SellerDeliveryOptions = {
    rate_plan: 'own',
    coverage_type: 'selected',
    selected_states: ['LA', 'OG'],
    excluded_states: ['BO'],
    pricing_method: 'flat',
    flat: { currencyPrice: '1000' },
    included_weight_kg: 1,
    extra_weight_fee: { currencyPrice: '' },
  };

  it('has no "other states" step', () => {
    assert.deepEqual(domesticSteps(own, true), ['plan', 'coverage', 'pickup', 'method', 'rates', 'review']);
    assert.deepEqual(domesticSteps({ ...own, coverage_type: 'local' }, false), ['coverage', 'pickup', 'method', 'rates', 'review']);
  });

  it('offers price per km only for "Only in my state"', () => {
    assert.ok(methodsFor('local').includes('per_km'));
    assert.deepEqual(methodsFor('selected'), ['distance_bands', 'flat']);
    assert.deepEqual(methodsFor('nationwide'), ['distance_bands', 'flat']);
    assert.match(validateDomesticStep('method', { ...own, coverage_type: 'nationwide', pricing_method: 'per_km' }) ?? '', /Choose/);
  });

  it('allows "My state + states I choose" with no extra states (own state only)', () => {
    assert.equal(validateDomesticStep('coverage', { ...own, selected_states: [] }), null);
    assert.match(validateDomesticStep('coverage', { ...own, coverage_type: 'local', local_radius_km: '' }) ?? '', /distance/);
  });

  it('saves the own state out of the list, and left-out states only for "All of Nigeria"', () => {
    const saved = finalizeDomesticOptions(own, 'LA');
    assert.deepEqual([saved.selected_states, saved.excluded_states, 'other_states' in saved], [['OG'], [], false]);
    assert.deepEqual(finalizeDomesticOptions({ ...own, coverage_type: 'nationwide' }).excluded_states, ['BO']);
  });

  it('summarises setups with the new names', () => {
    assert.equal(
      sellerDeliverySummary({ coverage_type: 'local', local_radius_km: 20, pricing_method: 'per_km' }, 'domestic', 'ngn'),
      'Only in my state · within 20 km · price per km',
    );
    assert.equal(sellerDeliverySummary({ ...own, selected_states: ['OG'] }, 'domestic', 'ngn'), 'My state + 1 state · flat rate');
    assert.equal(sellerDeliverySummary({ ...own, selected_states: [] }, 'domestic', 'ngn'), 'My state only · flat rate');
    assert.equal(sellerDeliverySummary({ rate_plan: 'afoma_standard' }, 'domestic', 'ngn'), 'AFOMA prices · All of Nigeria');
  });
});

it('big prices show with commas', () => {
  assert.deepEqual(['125000', '999', '1234567.5', '', '0.25'].map(groupThousands), ['125,000', '999', '1,234,567.5', '', '0.25']);
});

it('ranges: each starts where the one before ends, and a new one keeps the last without a limit', () => {
  const ranges = [{ max_km: 10, currencyPrice: 2000 }, { max_km: '36', currencyPrice: 4000 }, { max_km: null, currencyPrice: 9000 }];
  assert.deepEqual(ranges.map((_, i) => rangeLabel(ranges, i, 'max_km')), ['0–10 km', '10–36 km', 'Over 36 km']);
  const added = addRange(ranges, 'max_km');
  assert.deepEqual(added.slice(2), [{ max_km: 46, currencyPrice: 9000 }, { max_km: null, currencyPrice: '' }]);
  assert.deepEqual(setNoLimit(ranges, 'max_km', false)[2], { max_km: 46, currencyPrice: 9000 });
  assert.deepEqual(addRange([{ max_kg: 5, currencyPrice: 1 }], 'max_kg')[1], { max_kg: 10, currencyPrice: '' });
});
