import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { SellerProfile } from '../types/sellerProfile';
import { canSellerCreateProducts, getSellerListingBlock, SELLER_LISTING_UNAVAILABLE_MESSAGE } from './sellerProductGate';

const setUp: SellerProfile = {
  country: 'Nigeria',
  profileSetup: {
    basicInfo: true,
    sellerDetails: true,
    sellerPolicies: true,
    paymentInfo: true,
    currency: true,
    domesticShipping: true,
    internationalShipping: true,
  },
};

describe('listing gate (web AddListing)', () => {
  it('a set-up shop in Nigeria may list', () => {
    assert.equal(getSellerListingBlock(setUp), null);
    assert.equal(canSellerCreateProducts({ ...setUp, country: undefined, countryCode: 'ng' }), true);
  });
  it('a shop outside Nigeria, or an account that cannot list, is told selling is unavailable', () => {
    assert.equal(getSellerListingBlock({ ...setUp, country: 'Ghana' }), 'unavailable');
    assert.equal(getSellerListingBlock({ ...setUp, canCreateListings: false }), 'unavailable');
    assert.equal(
      getSellerListingBlock({ ...setUp, membershipTier: 'growth_creator', billingCycle: 'monthly', subscriptionStatus: 'canceled' }),
      'unavailable',
    );
    assert.equal(getSellerListingBlock({ ...setUp, canCreateListings: true, membershipTier: 'growth_creator', billingCycle: 'monthly' }), null);
  });
  it('unfinished setup or no address country goes to setup', () => {
    assert.equal(getSellerListingBlock({ ...setUp, profileSetup: { ...setUp.profileSetup, sellerPolicies: false } }), 'setup');
    assert.equal(getSellerListingBlock({ ...setUp, country: '' }), 'setup');
    assert.equal(getSellerListingBlock(undefined), 'setup');
  });
  it('the message is neutral for the App Store', () => {
    assert.doesNotMatch(SELLER_LISTING_UNAVAILABLE_MESSAGE, /plan|pay|subscri|membership|website|upgrade/i);
  });
});
