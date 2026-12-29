import { birthDateForInput, birthDateToSave } from '../../../utils/birthDate';
import { optionalPhoneError } from '../../../utils/phoneNumber';
import { pickGeoFields, type GeoFields } from '../../../utils/geoFields';
import type { SellerProfile, SellerSetupSectionId } from '../types/sellerProfile';
import { SELLER_CUSTOM_RETURN_POLICY_VALUE } from './sellerPolicyOptions';
import type { CountryStateSelection } from '../../../utils/regionOptions';
import { createCountryStateSelection } from '../../../utils/regionOptions';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALPHABETS_PATTERN = /^[A-Za-z\s]+$/;
const NUMBERS_PATTERN = /^[0-9]+$/;
const ALPHANUMERIC_PATTERN = /^[0-9a-zA-Z]+$/;

/** API may return numeric fields (e.g. accountNumber) — normalize for form state. */
function toTrimmedString(value: unknown): string {
  if (value == null || value === '') return '';
  return String(value).trim();
}

export interface SellerPolicyFaqEntry {
  question: string;
  answer: string;
}

export interface BasicInfoFormValues {
  firstName: string;
  lastName: string;
  email: string;
  gender: string;
  dob: string;
  phone: string;
}

export interface SellerDetailsFormValues {
  storeTitle: string;
  storeDesc: string;
  tiktok: string;
  facebook: string;
  instagram: string;
  storeBanner: string;
  storeLogo: string;
  userProfile: string;
}

export interface SellerAddressFormValues extends GeoFields {
  country: string;
  countryCode: string;
  state: string;
  stateCode: string;
  streetAddress: string;
  city: string;
  ZipCode: string;
}

export interface PaymentInfoFormValues {
  accountHolderName: string;
  accountNumber: string;
  swiftCode: string;
  bankName: string;
  ibanNumber: string;
}

export interface SellerPoliciesFormValues {
  cancellationPolicy: boolean;
  cancellationPolicyTime: string;
  returnPolicy: boolean;
  returnPolicyDetails: string;
  faqList: SellerPolicyFaqEntry[];
}

export interface CurrencyFormValues {
  currency: string;
}

export type SellerSectionFormValues =
  | BasicInfoFormValues
  | SellerAddressFormValues
  | SellerDetailsFormValues
  | PaymentInfoFormValues
  | SellerPoliciesFormValues
  | CurrencyFormValues;

export function basicInfoFormFromProfile(profile?: SellerProfile | null): BasicInfoFormValues {
  return {
    firstName: profile?.firstName?.trim() ?? '',
    lastName: profile?.lastName?.trim() ?? '',
    email: profile?.email?.trim() ?? '',
    gender: profile?.gender?.trim() ?? '',
    dob: birthDateForInput(profile?.DOB),
    phone: profile?.phone?.trim() ?? '',
  };
}

export function sellerDetailsFormFromProfile(profile?: SellerProfile | null): SellerDetailsFormValues {
  return {
    storeTitle: profile?.storeTitle?.trim() ?? '',
    storeDesc: profile?.storeDesc?.trim() ?? '',
    tiktok: profile?.tiktok?.trim() ?? profile?.twitter?.trim() ?? '',
    facebook: profile?.facebook?.trim() ?? '',
    instagram: profile?.instagram?.trim() ?? '',
    storeBanner: profile?.storeBanner?.trim() ?? '',
    storeLogo: profile?.storeLogo?.trim() ?? '',
    userProfile: profile?.userProfile?.trim() ?? '',
  };
}

/** Shops are in Nigeria for now: the server refuses another country (web locks it too). */
export const SHOP_COUNTRY = { country: 'Nigeria', countryCode: 'NG' } as const;
export const SHOP_COUNTRY_OPTIONS = [{ label: SHOP_COUNTRY.country, value: SHOP_COUNTRY.country }];

const isShopCountry = (country?: string, countryCode?: string) =>
  countryCode?.trim().toUpperCase() === SHOP_COUNTRY.countryCode ||
  country?.trim().toLowerCase() === SHOP_COUNTRY.country.toLowerCase();

export function sellerAddressFormFromProfile(profile?: SellerProfile | null): SellerAddressFormValues {
  // Another country's state doesn't fit Nigeria, so it is chosen again.
  const inShopCountry = isShopCountry(profile?.country, profile?.countryCode);
  const selection = createCountryStateSelection(SHOP_COUNTRY.country, inShopCountry ? profile?.state ?? '' : '', {
    countryCode: SHOP_COUNTRY.countryCode,
    stateCode: inShopCountry ? profile?.stateCode : undefined,
  });

  return {
    country: selection.country,
    countryCode: selection.countryCode,
    state: selection.state,
    stateCode: selection.stateCode,
    streetAddress: profile?.streetAddress?.trim() ?? '',
    city: profile?.city?.trim() ?? '',
    ZipCode: profile?.ZipCode?.trim() ?? '',
    ...pickGeoFields(profile),
  };
}

export function sellerAddressSelectionFromForm(values: SellerAddressFormValues): CountryStateSelection {
  return createCountryStateSelection(values.country, values.state, {
    countryCode: values.countryCode,
    stateCode: values.stateCode,
  });
}

export function paymentInfoFormFromProfile(profile?: SellerProfile | null): PaymentInfoFormValues {
  const payment = profile?.paymentInfo?.[0];
  return {
    accountHolderName: toTrimmedString(payment?.accountHolderName),
    accountNumber: toTrimmedString(payment?.accountNumber),
    swiftCode: toTrimmedString(payment?.swiftCode),
    bankName: toTrimmedString(payment?.bankName),
    ibanNumber: toTrimmedString(payment?.ibanNumber),
  };
}

export function sellerPoliciesFormFromProfile(profile?: SellerProfile | null): SellerPoliciesFormValues {
  const faqList = Array.isArray(profile?.storePolicy?.faqList)
    ? profile.storePolicy.faqList
        .map((entry) => ({
          question: entry.question?.trim() ?? '',
          answer: entry.answer?.trim() ?? '',
        }))
        .filter((entry) => entry.question || entry.answer)
    : [];

  return {
    cancellationPolicy: profile?.storePolicy?.cancellationPolicy === true,
    cancellationPolicyTime: String(profile?.storePolicy?.cancellationPolicyTime ?? ''),
    returnPolicy: profile?.storePolicy?.returnPolicy === true,
    returnPolicyDetails: profile?.storePolicy?.returnPolicyDetails?.trim() ?? '',
    faqList,
  };
}

export function currencyFormFromProfile(profile?: SellerProfile | null): CurrencyFormValues {
  return {
    currency: profile?.shippingConfigId?.currency?.trim().toLowerCase() || 'ngn',
  };
}

export function validateBasicInfoForm(
  values: BasicInfoFormValues,
  profile?: SellerProfile | null,
): Partial<Record<keyof BasicInfoFormValues, string>> {
  const errors: Partial<Record<keyof BasicInfoFormValues, string>> = {};
  if (!values.firstName.trim()) errors.firstName = 'Required';
  else if (!ALPHABETS_PATTERN.test(values.firstName.trim())) errors.firstName = 'Only alphabets allowed';
  if (!values.lastName.trim()) errors.lastName = 'Required';
  if (!values.email.trim()) errors.email = 'Required';
  else if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = 'Invalid email';
  const phoneError = optionalPhoneError(values.phone, profile?.countryCode || profile?.country, profile?.phone);
  if (phoneError) errors.phone = phoneError;
  // Gender and date of birth are optional (App Store 5.1.1): selling does not need them.
  return errors;
}

export function validateSellerAddressForm(
  values: SellerAddressFormValues,
): Partial<Record<keyof SellerAddressFormValues, string>> {
  const errors: Partial<Record<keyof SellerAddressFormValues, string>> = {};
  if (!values.country.trim()) errors.country = 'Required';
  if (!values.state.trim()) errors.state = 'Required';
  if (!values.streetAddress.trim()) errors.streetAddress = 'Required';
  if (!values.city.trim()) errors.city = 'Required';
  if (!values.ZipCode.trim()) errors.ZipCode = 'Required';
  return errors;
}

export function validateSellerDetailsForm(
  values: SellerDetailsFormValues,
): Partial<Record<keyof SellerDetailsFormValues, string>> {
  const errors: Partial<Record<keyof SellerDetailsFormValues, string>> = {};
  if (!values.storeTitle.trim()) errors.storeTitle = 'Required';
  if (!values.storeDesc.trim()) errors.storeDesc = 'Required';
  if (values.storeDesc.length > 1000) errors.storeDesc = 'Max 1000 characters';
  return errors;
}

/** Bank numbers are often pasted in groups: "0123 4567 89". */
const noSpaces = (value: string) => value.replace(/\s/g, '');

export function validatePaymentInfoForm(
  values: PaymentInfoFormValues,
): Partial<Record<keyof PaymentInfoFormValues, string>> {
  const errors: Partial<Record<keyof PaymentInfoFormValues, string>> = {};
  // AFOMA pays by hand to this account, so it needs all three (web: BankDetailsEditor). SWIFT and IBAN are optional.
  const accountNumber = noSpaces(values.accountNumber);
  if (!values.accountHolderName.trim()) errors.accountHolderName = "Enter the account holder's name";
  if (!accountNumber) errors.accountNumber = 'Enter the account number';
  else if (!NUMBERS_PATTERN.test(accountNumber)) errors.accountNumber = 'Use numbers only';
  if (!values.bankName.trim()) errors.bankName = 'Enter the bank name';
  if (noSpaces(values.swiftCode) && !ALPHANUMERIC_PATTERN.test(noSpaces(values.swiftCode))) {
    errors.swiftCode = 'Use letters and numbers only';
  }
  if (noSpaces(values.ibanNumber) && !ALPHANUMERIC_PATTERN.test(noSpaces(values.ibanNumber))) {
    errors.ibanNumber = 'Use letters and numbers only';
  }
  return errors;
}

export function validateSellerPoliciesForm(
  values: SellerPoliciesFormValues,
): Partial<Record<keyof SellerPoliciesFormValues, string>> {
  const errors: Partial<Record<keyof SellerPoliciesFormValues, string>> = {};
  if (!values.cancellationPolicy) errors.cancellationPolicy = 'Required';
  if (values.cancellationPolicy && !values.cancellationPolicyTime.trim()) {
    errors.cancellationPolicyTime = 'Choose a cancellation window';
  }
  if (!values.returnPolicy) errors.returnPolicy = 'Required';
  if (
    values.returnPolicy &&
    (!values.returnPolicyDetails.trim() ||
      values.returnPolicyDetails.trim() === SELLER_CUSTOM_RETURN_POLICY_VALUE)
  ) {
    errors.returnPolicyDetails = 'Choose or enter return policy details';
  }
  return errors;
}

export function validateCurrencyForm(values: CurrencyFormValues): Partial<Record<keyof CurrencyFormValues, string>> {
  const errors: Partial<Record<keyof CurrencyFormValues, string>> = {};
  if (!values.currency.trim()) errors.currency = 'Required';
  return errors;
}

export function buildBasicInfoPayload(values: BasicInfoFormValues) {
  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    email: values.email.trim(),
    // Optional fields: leave them out when empty so the API keeps any saved value.
    ...(values.dob.trim() ? { DOB: birthDateToSave(values.dob) ?? undefined } : {}),
    ...(values.gender.trim() ? { gender: values.gender.trim() } : {}),
    phone: values.phone.trim(),
    data: 'basicInfo',
    profileSetup: { basicInfo: true },
  };
}

export function buildSellerDetailsPayload(values: SellerDetailsFormValues, profile?: SellerProfile | null) {
  return {
    storeTitle: values.storeTitle.trim() || undefined,
    storeDesc: values.storeDesc.trim(),
    tiktok: values.tiktok.trim() || undefined,
    facebook: values.facebook.trim() || undefined,
    instagram: values.instagram.trim() || undefined,
    storeBanner: values.storeBanner.trim() || profile?.storeBanner,
    storeLogo: values.storeLogo.trim() || profile?.storeLogo,
    userProfile: values.userProfile.trim() || profile?.userProfile,
    slug: profile?.slug,
    data: 'sellerDetails',
    profileSetup: { sellerDetails: true },
  };
}

export function buildSellerAddressPayload(values: SellerAddressFormValues) {
  const selection = sellerAddressSelectionFromForm(values);

  return {
    country: SHOP_COUNTRY.country,
    countryCode: SHOP_COUNTRY.countryCode,
    state: selection.state.trim(),
    stateCode: selection.stateCode.trim() || undefined,
    streetAddress: values.streetAddress.trim(),
    city: values.city.trim(),
    ZipCode: values.ZipCode.trim(),
    ...pickGeoFields(values),
  };
}

export function buildPaymentInfoPayload(values: PaymentInfoFormValues, profile?: SellerProfile | null) {
  return {
    paymentInfo: [
      {
        accountHolderName: values.accountHolderName.trim(),
        accountNumber: noSpaces(values.accountNumber),
        swiftCode: noSpaces(values.swiftCode) || undefined,
        bankName: values.bankName.trim() || undefined,
        ibanNumber: noSpaces(values.ibanNumber) || undefined,
        productStatus: profile?.status,
      },
    ],
    data: 'paymentInfo',
    profileSetup: { paymentInfo: true },
  };
}

export function buildSellerPoliciesPayload(values: SellerPoliciesFormValues) {
  const returnPolicyDetailsRaw = values.returnPolicyDetails.trim();
  const returnPolicyDetails =
    returnPolicyDetailsRaw && returnPolicyDetailsRaw !== SELLER_CUSTOM_RETURN_POLICY_VALUE
      ? returnPolicyDetailsRaw
      : undefined;

  const faqList = values.faqList
    .map((entry) => ({
      question: entry.question.trim(),
      answer: entry.answer.trim(),
    }))
    .filter((entry) => entry.question && entry.answer);

  return {
    storePolicy: {
      cancellationPolicy: values.cancellationPolicy,
      cancellationPolicyTime: values.cancellationPolicyTime.trim() || undefined,
      returnPolicy: values.returnPolicy,
      returnPolicyDetails,
      faqList,
    },
    data: 'sellerPolicies',
    profileSetup: { sellerPolicies: true },
  };
}

/** @deprecated Use `useShippingCurrencyOptions` — web loads the full currency catalog. */
export const CURRENCY_OPTIONS = [
  // { label: 'CAD — Canadian Dollar', value: 'cad' },
  // { label: 'USD — US Dollar', value: 'usd' },
  // { label: 'EUR — Euro', value: 'eur' },
  // { label: 'GBP — British Pound', value: 'gbp' },
  { label: 'NGN — Nigerian Naira', value: 'ngn' },
];

/** The website's words (lib/sellerAccount.js there), as on My Account and the setup checklist. */
export function getSectionTitle(sectionId: SellerSetupSectionId): string {
  switch (sectionId) {
    case 'basicInfo':
      return 'Profile';
    case 'address':
      return 'Shop address';
    case 'sellerDetails':
      return 'Shop details';
    case 'paymentInfo':
      return 'Payouts';
    case 'sellerPolicies':
      return 'Shop policies';
    case 'currency':
      return 'Currency';
    case 'domesticShipping':
      return 'Domestic Shipping';
    case 'internationalShipping':
      return 'International Shipping';
    default:
      return 'Setup';
  }
}
