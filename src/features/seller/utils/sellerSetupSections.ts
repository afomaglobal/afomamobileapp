import type {
  SellerProfile,
  SellerProfileSetup,
  SellerSetupSectionDefinition,
  SellerSetupSectionId,
} from '../types/sellerProfile';
import { getProfileSetupFromShippingConfig } from '../shipping/utils/sellerShippingMappers';

function effectiveProfileSetup(
  profileSetup: SellerProfileSetup | undefined,
  profile?: SellerProfile | null,
): SellerProfileSetup {
  const config = profile?.shippingConfigId;
  const derived =
    config && typeof config === 'object'
      ? getProfileSetupFromShippingConfig(config)
      : {};

  return {
    ...(profileSetup ?? {}),
    ...derived,
  };
}

/** Ordered gated sections — matches web product-creation checklist priority. */
/** Business address — web onboarding step, not a profileSetup gate. */
export const SELLER_ADDRESS_SECTION: SellerSetupSectionDefinition = {
  id: 'address',
  title: 'Business Address',
  description: 'Pickup and shipping address for your shop',
};

/** Seven gated sections that control product creation. */
export const SELLER_SETUP_SECTIONS: SellerSetupSectionDefinition[] = [
  {
    id: 'basicInfo',
    title: 'Basic Information',
    description: 'Name, email, and contact details',
    setupFlag: 'basicInfo',
  },
  {
    id: 'sellerDetails',
    title: 'Seller Details',
    description: 'Store name, description, and social links',
    setupFlag: 'sellerDetails',
  },
  {
    id: 'paymentInfo',
    title: 'Payment Information',
    description: 'Optional. Bank details for payouts, needed before you get paid',
    setupFlag: 'paymentInfo',
    // Not needed to list products (App Store 5.1.1): asked for when the seller wants a payout.
    optional: true,
  },
  {
    id: 'sellerPolicies',
    title: 'Seller Policies',
    description: 'Cancellation and return policies',
    setupFlag: 'sellerPolicies',
  },
  {
    id: 'currency',
    title: 'Currency',
    description: 'Store currency for shipping and pricing',
    setupFlag: 'currency',
  },
  {
    id: 'domesticShipping',
    title: 'Domestic Shipping',
    description: 'Shipping options within your region',
    setupFlag: 'domesticShipping',
  },
  {
    id: 'internationalShipping',
    title: 'International Shipping',
    description: 'Shipping options for international orders',
    setupFlag: 'internationalShipping',
  },
];

/** Sections that must be complete before listing products. */
export const SELLER_REQUIRED_SETUP_SECTIONS = SELLER_SETUP_SECTIONS.filter((section) => !section.optional);

export const SELLER_SETUP_SECTION_COUNT = SELLER_REQUIRED_SETUP_SECTIONS.length;

/** Setup checklist order shown on SellerSetupScreen (address inserted after basic info). */
export const SELLER_SETUP_SCREEN_SECTIONS: SellerSetupSectionDefinition[] = [
  SELLER_SETUP_SECTIONS[0],
  SELLER_ADDRESS_SECTION,
  ...SELLER_SETUP_SECTIONS.slice(1),
];

export const SELLER_SETUP_SCREEN_SECTION_COUNT = SELLER_SETUP_SCREEN_SECTIONS.filter(
  (section) => !section.optional,
).length;

export function isSellerAddressComplete(profile?: SellerProfile | null): boolean {
  return Boolean(
    profile?.country?.trim() &&
      profile?.streetAddress?.trim() &&
      profile?.city?.trim() &&
      profile?.state?.trim() &&
      profile?.ZipCode?.trim(),
  );
}

export function isSectionComplete(
  profileSetup: SellerProfileSetup | undefined,
  sectionId: SellerSetupSectionId,
  profile?: SellerProfile | null,
): boolean {
  if (sectionId === 'address') {
    return isSellerAddressComplete(profile);
  }

  const section = SELLER_SETUP_SECTIONS.find((item) => item.id === sectionId);
  if (!section?.setupFlag) {
    return false;
  }

  const setup = effectiveProfileSetup(profileSetup, profile);
  return setup[section.setupFlag] === true;
}

export function isSetupSectionComplete(
  sectionId: SellerSetupSectionId,
  profileSetup: SellerProfileSetup | undefined,
  profile?: SellerProfile | null,
): boolean {
  return isSectionComplete(profileSetup, sectionId, profile);
}

export function countCompletedSetupScreenSections(
  profileSetup?: SellerProfileSetup,
  profile?: SellerProfile | null,
): number {
  return SELLER_SETUP_SCREEN_SECTIONS.filter(
    (section) => !section.optional && isSetupSectionComplete(section.id, profileSetup, profile),
  ).length;
}

export function isSellerSetupFlowComplete(
  profileSetup?: SellerProfileSetup,
  profile?: SellerProfile | null,
): boolean {
  return countCompletedSetupScreenSections(profileSetup, profile) >= SELLER_SETUP_SCREEN_SECTION_COUNT;
}

export function countCompletedSetupSections(
  profileSetup?: SellerProfileSetup,
  profile?: SellerProfile | null,
): number {
  return SELLER_REQUIRED_SETUP_SECTIONS.filter(
    (section) =>
      section.setupFlag &&
      isSectionComplete(profileSetup, section.id, profile),
  ).length;
}

export function isSellerProductCreationAllowed(
  profileSetup?: SellerProfileSetup,
  profile?: SellerProfile | null,
): boolean {
  return SELLER_REQUIRED_SETUP_SECTIONS.every((section) => {
    if (!section.setupFlag) {
      return true;
    }

    return isSectionComplete(profileSetup, section.id, profile);
  });
}

export function getFirstIncompleteSetupSection(
  profile?: SellerProfile | null,
): SellerSetupSectionId | undefined {
  return SELLER_REQUIRED_SETUP_SECTIONS.find((section) => {
    if (!section.setupFlag) {
      return false;
    }

    return !isSectionComplete(profile?.profileSetup, section.id, profile);
  })?.id;
}

/** Continue-setup navigation — includes address between basic info and seller details (web parity). */
export function getContinueSetupSection(
  profile?: SellerProfile | null,
): SellerSetupSectionId | undefined {
  const profileSetup = profile?.profileSetup;

  if (
    profileSetup?.basicInfo === true &&
    !isSellerAddressComplete(profile) &&
    profileSetup?.sellerDetails !== true
  ) {
    return 'address';
  }

  return getFirstIncompleteSetupSection(profile);
}

/** Bank details saved: payouts can be sent. */
export function isSellerPayoutInfoComplete(profile?: SellerProfile | null): boolean {
  return isSectionComplete(profile?.profileSetup, 'paymentInfo', profile);
}

export function getSellerDisplayName(profile?: SellerProfile | null): string {
  const name = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ').trim();
  return name || profile?.storeTitle?.trim() || 'Seller';
}

export function getSellerStoreLabel(profile?: SellerProfile | null): string {
  return profile?.storeTitle?.trim() || 'Your store';
}
