import { birthDateForInput, birthDateToSave } from '../../../utils/birthDate';
import { optionalPhoneError } from '../../../utils/phoneNumber';
import { pickGeoFields, type GeoFields } from '../../../utils/geoFields';
import type { StoredUserProfile } from '../../auth/types';
import type { UpdateUserProfileRequest, UserProfileResponse } from '../../../services/api/usersApi';
import { resolveUserProfileImageUrl } from '../../../utils/resolveUserProfileImageUrl';
import { resolveAddressRegionCodes } from '../../checkout/utils/resolveAddressRegionCodes';
import { resolveCountryStateSelection } from '../../../utils/regionOptions';
import { isValidEmail } from '../../auth/utils/validation';
import type { AccountEditSection } from './accountSections';

export type AccountDetailsFormField =
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'phone'
  | 'gender'
  | 'dob'
  | 'country'
  | 'state'
  | 'countryCode'
  | 'stateCode'
  | 'city'
  | 'streetAddress'
  | 'zipCode'
  | 'web3address'
  | 'networkType';

export interface AccountDetailsFormValues extends GeoFields {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  gender: string;
  dob: string;
  country: string;
  state: string;
  countryCode: string;
  stateCode: string;
  city: string;
  streetAddress: string;
  zipCode: string;
  web3address: string;
  networkType: string;
}

export type AccountDetailsFormErrors = Partial<Record<AccountDetailsFormField, string>>;

export const GENDER_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
] as const;

export function emptyAccountDetailsFormValues(): AccountDetailsFormValues {
  return {
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    gender: '',
    dob: '',
    country: '',
    state: '',
    countryCode: '',
    stateCode: '',
    city: '',
    streetAddress: '',
    zipCode: '',
    web3address: '',
    networkType: '',
  };
}

function mapRegionFields(
  profile: UserProfileResponse,
  cachedUser?: StoredUserProfile | null,
) {
  return resolveCountryStateSelection({
    country: profile.country ?? profile.countryName ?? cachedUser?.country ?? cachedUser?.countryName,
    state: profile.state ?? cachedUser?.state,
    countryCode: profile.countryCode ?? cachedUser?.countryCode,
    stateCode: profile.stateCode ?? cachedUser?.stateCode,
  });
}

export function accountDetailsFormFromProfile(
  profile: UserProfileResponse,
  cachedUser?: StoredUserProfile | null,
): AccountDetailsFormValues {
  const region = mapRegionFields(profile, cachedUser);

  return {
    firstName: profile.firstName ?? cachedUser?.firstName ?? '',
    lastName: profile.lastName ?? cachedUser?.lastName ?? '',
    email: profile.email ?? cachedUser?.email ?? '',
    phone: profile.phone ?? profile.moNumber ?? cachedUser?.phone ?? cachedUser?.moNumber ?? '',
    gender: profile.gender ?? cachedUser?.gender ?? '',
    dob: birthDateForInput(profile.DOB ?? cachedUser?.DOB),
    country: region.country,
    state: region.state,
    countryCode: region.countryCode,
    stateCode: region.stateCode,
    city: profile.city ?? cachedUser?.city ?? '',
    streetAddress: profile.streetAddress ?? cachedUser?.streetAddress ?? '',
    zipCode: profile.ZipCode ?? profile.zipcode ?? cachedUser?.ZipCode ?? cachedUser?.zipcode ?? '',
    web3address: profile.web3address ?? cachedUser?.web3address ?? '',
    networkType: profile.networkType ?? cachedUser?.networkType ?? '',
    ...pickGeoFields(profile.streetAddress ? profile : cachedUser),
  };
}

export function accountDetailsFormFromCachedUser(user: StoredUserProfile): AccountDetailsFormValues {
  const region = resolveCountryStateSelection({
    country: user.country ?? user.countryName,
    state: user.state,
    countryCode: user.countryCode,
    stateCode: user.stateCode,
  });

  return {
    firstName: user.firstName ?? '',
    lastName: user.lastName ?? '',
    email: user.email ?? '',
    phone: user.phone ?? user.moNumber ?? '',
    gender: user.gender ?? '',
    dob: birthDateForInput(user.DOB),
    country: region.country,
    state: region.state,
    countryCode: region.countryCode,
    stateCode: region.stateCode,
    city: user.city ?? '',
    streetAddress: user.streetAddress ?? '',
    zipCode: user.ZipCode ?? user.zipcode ?? '',
    web3address: user.web3address ?? '',
    networkType: user.networkType ?? '',
    ...pickGeoFields(user),
  };
}

function isValidDobInput(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return false;
  }

  const date = new Date(`${value.trim()}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime());
}

const ADDRESS_FIELDS = ['country', 'state', 'city', 'streetAddress', 'zipCode'] as const;
const ADDRESS_ERRORS: Record<(typeof ADDRESS_FIELDS)[number], string> = {
  country: 'Choose a country',
  state: 'Choose your state',
  city: 'Enter your city',
  streetAddress: 'Enter your street address',
  zipCode: 'Enter your postcode',
};

/**
 * The address may be left empty (App Store 5.1.1(v), checkout collects shipping), but a buyer who
 * adds or changes one gives all of it, same as web. The country alone is not an address: sign-up
 * saves it. An older incomplete address doesn't stop someone changing only their name.
 */
function addressErrors(
  values: AccountDetailsFormValues,
  saved?: Partial<AccountDetailsFormValues>,
): AccountDetailsFormErrors {
  const started = ADDRESS_FIELDS.some((field) => field !== 'country' && values[field].trim());
  const changed = ADDRESS_FIELDS.some((field) => values[field].trim() !== (saved?.[field] ?? '').trim());
  if (!started || !changed) return {};
  return Object.fromEntries(
    ADDRESS_FIELDS.filter((field) => !values[field].trim()).map((field) => [field, ADDRESS_ERRORS[field]]),
  );
}

/** `saved`: what the form was filled with. An affiliate's address stays optional, same as web. */
export function validateAccountDetailsForm(
  values: AccountDetailsFormValues,
  saved?: Partial<AccountDetailsFormValues>,
  userRole?: string,
): AccountDetailsFormErrors {
  const errors: AccountDetailsFormErrors = userRole === 'affiliate' ? {} : addressErrors(values, saved);

  if (!values.firstName.trim()) {
    errors.firstName = 'Required';
  }

  if (!values.lastName.trim()) {
    errors.lastName = 'Required';
  }

  if (!values.email.trim()) {
    errors.email = 'Required';
  } else if (!isValidEmail(values.email)) {
    errors.email = 'Invalid email address';
  }

  const phoneError = optionalPhoneError(values.phone, values.countryCode || values.country, saved?.phone);
  if (phoneError) {
    errors.phone = phoneError;
  }

  if (values.dob.trim() && !isValidDobInput(values.dob)) {
    errors.dob = 'Use YYYY-MM-DD';
  }

  return errors;
}

const PROFILE_FIELDS: AccountDetailsFormField[] = ['firstName', 'lastName', 'email', 'phone', 'gender', 'dob'];

/** What stops this section from being saved. Problems in the other one can't be seen or fixed here. */
export function validateAccountSection(
  section: AccountEditSection,
  values: AccountDetailsFormValues,
  saved?: Partial<AccountDetailsFormValues>,
  userRole?: string,
): AccountDetailsFormErrors {
  const errors = validateAccountDetailsForm(values, saved, userRole);
  const shown: AccountDetailsFormField[] = section === 'profile' ? PROFILE_FIELDS : [...ADDRESS_FIELDS, 'phone'];
  const own: AccountDetailsFormErrors = Object.fromEntries(Object.entries(errors).filter(([field]) => shown.includes(field as AccountDetailsFormField)));
  // It decides the currency an affiliate is paid in.
  if (section === 'address' && userRole === 'affiliate' && !values.country.trim()) {
    own.country = ADDRESS_ERRORS.country;
  }
  // Nothing filled in and nothing to remove: say what is missing instead of saving an empty address.
  if (section === 'address' && userRole !== 'affiliate') {
    const isEmpty = (address?: Partial<AccountDetailsFormValues>) =>
      ADDRESS_FIELDS.every((field) => field === 'country' || !address?.[field]?.trim());
    if (isEmpty(values) && isEmpty(saved)) {
      ADDRESS_FIELDS.filter((field) => !values[field].trim()).forEach((field) => {
        own[field] = ADDRESS_ERRORS[field];
      });
    }
  }
  return own;
}

/** Only what the section shows, same as web. */
export function buildAccountSectionRequest(
  section: AccountEditSection,
  values: AccountDetailsFormValues,
): Partial<UpdateUserProfileRequest> {
  const { firstName, lastName, DOB, gender, email, phone, web3address, ...address } = buildUpdateUserProfileRequest(values);
  return section === 'profile' ? { firstName, lastName, DOB, gender, email, phone } : { ...address, phone };
}

export function buildUpdateUserProfileRequest(
  values: AccountDetailsFormValues,
  existing?: UserProfileResponse,
): UpdateUserProfileRequest {
  const { countryCode, stateCode } = resolveAddressRegionCodes({
    country: values.country,
    state: values.state,
    countryCode: values.countryCode || existing?.countryCode,
    stateCode: values.stateCode || existing?.stateCode,
  });


  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    DOB: birthDateToSave(values.dob),
    gender: values.gender.trim() || undefined,
    email: values.email.trim(),
    phone: values.phone.trim(),
    web3address: values.web3address.trim() || undefined,
    country: values.country.trim(),
    state: values.state.trim(),
    city: values.city.trim(),
    streetAddress: values.streetAddress.trim(),
    ZipCode: values.zipCode.trim(),
    ...pickGeoFields(values),
    countryCode,
    stateCode,
  };
}

export function mapUserProfileToStoredProfile(
  profile: UserProfileResponse,
  authUserId: string,
  existing?: StoredUserProfile | null,
): StoredUserProfile {
  return {
    ...existing,
    userRole: profile.userRole ?? existing?.userRole,
    userId: profile.userId ?? profile._id ?? authUserId,
    _id: profile._id ?? profile.userId ?? authUserId,
    email: profile.email ?? existing?.email,
    firstName: profile.firstName ?? existing?.firstName,
    lastName: profile.lastName ?? existing?.lastName,
    gender: profile.gender ?? existing?.gender,
    DOB: profile.DOB ?? existing?.DOB,
    web3address: profile.web3address ?? existing?.web3address,
    networkType: profile.networkType ?? existing?.networkType,
    userProfile:
      resolveUserProfileImageUrl(profile.userProfile) ??
      resolveUserProfileImageUrl(existing?.userProfile),
    country: profile.country ?? profile.countryName ?? existing?.country,
    countryName: profile.countryName ?? profile.country ?? existing?.countryName,
    Country: profile.Country ?? existing?.Country,
    countryCode: profile.countryCode ?? existing?.countryCode,
    stateCode: profile.stateCode ?? existing?.stateCode,
    streetAddress: profile.streetAddress ?? existing?.streetAddress,
    state: profile.state ?? existing?.state,
    city: profile.city ?? existing?.city,
    ZipCode: profile.ZipCode ?? profile.zipcode ?? existing?.ZipCode,
    zipcode: profile.zipcode ?? profile.ZipCode ?? existing?.zipcode,
    phone: profile.phone ?? profile.moNumber ?? existing?.phone,
    moNumber: profile.moNumber ?? profile.phone ?? existing?.moNumber,
    company: profile.company ?? existing?.company,
    ...pickGeoFields(profile.streetAddress ? profile : existing),
  };
}

export function hasAccountDetailsFormErrors(errors: AccountDetailsFormErrors): boolean {
  return Object.keys(errors).length > 0;
}
