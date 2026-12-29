import type { Ionicons } from '@expo/vector-icons';

import type { UserProfileResponse } from '../../../services/api/usersApi';
import { formatPhone } from '../../../utils/phoneNumber';
import type { PayoutAccountOverview } from '../../payout/types/payoutAccount';
import { accountLine, payoutAccountText } from '../../payout/utils/payoutAccount';
import type { SellerProfile, SellerSetupSectionId } from '../../seller/types/sellerProfile';

/**
 * The cards of My Account: same sections, words, order and rules as the website
 * (lib/sellerAccount.js, AffiliateAccountOverview and AccountDetailsPanel there). Change both together.
 */
export interface AccountSection<Key extends string = string> {
  key: Key;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  blurb: string;
  done: boolean;
  /** What is filled in. */
  lines: string[];
  /** On its button while it isn't done. */
  add: string;
}

export type AccountEditSection = 'profile' | 'address';

const filled = (value: unknown): boolean => (typeof value === 'string' ? Boolean(value.trim()) : value != null);
const some = (lines: Array<string | false | null | undefined>): string[] => lines.filter((line): line is string => Boolean(line));
const cap = (text?: string): string => (text ? text[0].toUpperCase() + text.slice(1) : '');
const short = (text: string, max: number): string => (text.length > max ? `${text.slice(0, max)}…` : text);

function shownDate(value: string | undefined, options: Intl.DateTimeFormatOptions): string {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('en-US', options) : '';
}

/** "Dec 2026" */
export const monthOf = (value?: string): string => shownDate(value, { month: 'short', year: 'numeric' });

export const fullName = (person?: { firstName?: string; lastName?: string } | null): string =>
  some([person?.firstName, person?.lastName]).join(' ');

type Person = Pick<UserProfileResponse, 'firstName' | 'lastName' | 'email' | 'phone' | 'countryCode' | 'gender' | 'DOB'>;

const personLines = (person: Person): string[] =>
  some([
    fullName(person),
    person.email,
    formatPhone(person.phone, person.countryCode),
    some([cap(person.gender), shownDate(person.DOB, { year: 'numeric', month: 'short', day: 'numeric' })]).join(' · '),
  ]);

const profileSection = (person: Person) => ({
  key: 'profile' as const,
  icon: 'person-outline' as const,
  title: 'Profile',
  blurb: 'Your name and how we contact you',
  add: 'Add Profile',
  done: filled(person.firstName) && filled(person.lastName) && filled(person.phone),
  lines: personLines(person),
});

const userAddressLines = (user: UserProfileResponse): string[] =>
  some([user.streetAddress, some([user.city, user.state]).join(', '), some([user.country, user.ZipCode]).join(' ')]);

const maskAccount = (number?: string | number): string => {
  const digits = String(number ?? '').replace(/\s/g, '');
  return digits.length > 4 ? `•••• ${digits.slice(-4)}` : digits;
};

function shopLines(seller: SellerProfile): string[] {
  const socials = [seller.facebook, seller.instagram, seller.tiktok].filter(filled).length;
  const images = some([seller.storeLogo && 'logo', seller.storeBanner && 'banner']);
  return some([
    seller.storeTitle,
    seller.storeDesc && short(seller.storeDesc, 90),
    some([
      images.length ? `Has ${images.join(' and ')}` : 'No logo or banner yet',
      socials > 0 && `${socials} social link${socials === 1 ? '' : 's'}`,
    ]).join(' · '),
  ]);
}

function policyLines({ storePolicy }: SellerProfile): string[] {
  if (!storePolicy) {
    return [];
  }
  const returns = storePolicy.returnPolicy
    ? (storePolicy.returnPolicyDetails ?? '').split(' – ')[0] || 'Returns accepted'
    : 'No return policy set';
  const faqs = storePolicy.faqList?.length ?? 0;
  return some([
    storePolicy.cancellationPolicy
      ? `Cancel within ${storePolicy.cancellationPolicyTime || '24'} hours`
      : 'No cancellation window',
    short(returns, 70),
    faqs > 0 && `${faqs} FAQ${faqs === 1 ? '' : 's'}`,
  ]);
}

type SellerSection = AccountSection & { opens: SellerSetupSectionId };

export function sellerAccountSections(seller: SellerProfile): SellerSection[] {
  const payout = seller.paymentInfo?.[0];
  const policy = seller.storePolicy;
  return [
    { ...profileSection(seller), opens: 'basicInfo' },
    {
      key: 'address',
      opens: 'address',
      icon: 'location-outline',
      title: 'Shop address',
      blurb: 'Where couriers collect, and delivery prices start',
      add: 'Add Address',
      done: filled(seller.streetAddress) && filled(seller.city) && filled(seller.country),
      lines: some([seller.streetAddress, some([seller.city, seller.state]).join(', '), seller.country]),
    },
    {
      key: 'shop',
      opens: 'sellerDetails',
      icon: 'storefront-outline',
      title: 'Shop details',
      blurb: 'Name, description, logo and banner',
      add: 'Set Up Shop',
      done: filled(seller.storeTitle) && filled(seller.storeDesc),
      lines: shopLines(seller),
    },
    {
      key: 'payout',
      opens: 'paymentInfo',
      icon: 'business-outline',
      title: 'Payouts',
      blurb: 'The account your earnings go to',
      add: 'Set Up Payout Account',
      done: filled(payout?.bankName) && filled(payout?.accountNumber),
      lines: some([payout?.bankName, maskAccount(payout?.accountNumber), payout?.accountHolderName]),
    },
    {
      key: 'policies',
      opens: 'sellerPolicies',
      icon: 'document-text-outline',
      title: 'Shop policies',
      blurb: 'Cancellations, returns and FAQs',
      add: 'Set Policies',
      done: Boolean(
        policy && (typeof policy.returnPolicy === 'boolean' || filled(policy.returnPolicyDetails) || policy.faqList?.length),
      ),
      lines: policyLines(seller),
    },
  ];
}

/** `payout`: null when it can't be loaded. */
export function affiliateAccountSections(
  user: UserProfileResponse,
  payout: PayoutAccountOverview | null,
): AccountSection<AccountEditSection | 'payout'>[] {
  return [
    profileSection(user),
    {
      key: 'address',
      icon: 'location-outline',
      title: 'Address',
      blurb: 'Your country decides the currency you are paid in',
      add: 'Add Address',
      done: filled(user.streetAddress) && filled(user.city) && filled(user.country),
      lines: userAddressLines(user),
    },
    {
      key: 'payout',
      icon: 'business-outline',
      title: 'Payouts',
      blurb: 'The account your earnings go to',
      add: 'Set Up Payout Account',
      // Where payouts aren't automatic AFOMA pays by hand, so there is nothing they must add.
      done: Boolean(payout && (payout.account ? !payout.account.failed : !payout.automatic)),
      lines: payout
        ? some([payout.account && accountLine(payout.account), payout.account?.holderName, payoutAccountText(payout)])
        : ["We couldn't load your payout account."],
    },
  ];
}

/** A buyer's or an admin's. */
export function memberAccountSections(user: UserProfileResponse): AccountSection<AccountEditSection>[] {
  const address = userAddressLines(user);
  return [
    {
      ...profileSection(user),
      title: 'Personal details',
      blurb: 'Name, email and phone',
      add: 'Edit',
      done: filled(user.firstName) && filled(user.email),
    },
    {
      key: 'address',
      icon: 'location-outline',
      title: 'Address',
      blurb: 'Fills in checkout for you',
      add: 'Add Address',
      done: address.length > 0,
      lines: address.length ? address : ['No address saved. Checkout will ask for one.'],
    },
  ];
}
