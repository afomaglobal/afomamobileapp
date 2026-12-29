import type { SellerProfile } from '../types/sellerProfile';
import { isSellerProductCreationAllowed } from './sellerSetupSections';

/**
 * Why a seller can't add a listing (web lib/sellerListingEligibility.js, AddListing.jsx):
 * 'unavailable' — the shop is outside Nigeria or its account can't list right now;
 * 'setup' — shop setup isn't finished. null when listing is allowed.
 */
export type SellerListingBlock = 'unavailable' | 'setup' | null;

function isNigeriaShop(profile: SellerProfile): boolean {
  return (
    String(profile.countryCode ?? '').trim().toUpperCase() === 'NG' ||
    String(profile.country ?? '').trim().toLowerCase() === 'nigeria'
  );
}

/** Same as the backend's canSellerCreateListings; GET /sellers/:id sends it as `canCreateListings`. */
function accountCanList(profile: SellerProfile): boolean {
  if (typeof profile.canCreateListings === 'boolean') {
    return profile.canCreateListings;
  }
  const paidTier = profile.membershipTier === 'growth_creator' || profile.membershipTier === 'pro_exporter';
  const paidCycle = profile.billingCycle === 'monthly' || profile.billingCycle === 'annual';
  if (!paidTier || !paidCycle) {
    return true;
  }
  const active = profile.subscriptionStatus === 'active' || profile.subscriptionStatus === 'trialing';
  return profile.status !== 'Pending' && active;
}

export function getSellerListingBlock(profile?: SellerProfile | null): SellerListingBlock {
  const hasCountry = Boolean(profile?.country?.trim() || profile?.countryCode?.trim());
  if (profile && hasCountry && !isNigeriaShop(profile)) {
    return 'unavailable';
  }
  if (profile && !accountCanList(profile)) {
    return 'unavailable';
  }
  // No country yet: the shop address step of setup asks for it.
  if (!hasCountry || !isSellerProductCreationAllowed(profile?.profileSetup, profile)) {
    return 'setup';
  }
  return null;
}

/**
 * Product creation gate (web parity: components/listing/AddListing.jsx).
 * Uses `profileSetup` plus saved shipping config when flags are out of sync.
 */
export function canSellerCreateProducts(profile?: SellerProfile | null): boolean {
  return getSellerListingBlock(profile) === null;
}

export const SELLER_PRODUCT_CREATION_BLOCKED_MESSAGE =
  'Please complete your profile setup before creating products.';

/** Neutral on purpose (App Store 3.1.1): no plans, payments or website. */
export const SELLER_LISTING_UNAVAILABLE_MESSAGE = "Selling isn't available for this shop right now.";
