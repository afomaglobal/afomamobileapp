import { pickGeoFields, type GeoFields } from '../../../utils/geoFields';
import type { SavedUserAddress } from '../../../services/api/usersApi';

export interface DeliveryAddressListItem extends SavedUserAddress {
  id: number;
  isDefault?: boolean;
}

export interface SavedAddressFormValues extends GeoFields {
  firstName: string;
  lastName: string;
  streetAddress: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  countryCode?: string;
  stateCode?: string;
  phone: string;
}

export type SavedAddressFormField = keyof SavedAddressFormValues;

export function emptySavedAddressFormValues(): SavedAddressFormValues {
  return {
    firstName: '',
    lastName: '',
    streetAddress: '',
    city: '',
    state: '',
    zip: '',
    country: '',
    countryCode: '',
    stateCode: '',
    phone: '',
  };
}

export function deliveryAddressToFormValues(
  address: DeliveryAddressListItem | null | undefined,
  fallbackPhone = '',
): SavedAddressFormValues {
  if (!address) {
    return emptySavedAddressFormValues();
  }

  return {
    firstName: address.firstName?.trim() ?? '',
    lastName: address.lastName?.trim() ?? '',
    streetAddress: address.streetAddress?.trim() ?? '',
    city: address.city?.trim() ?? '',
    state: address.state?.trim() ?? '',
    zip: address.ZipCode?.trim() ?? address.zipcode?.trim() ?? '',
    country: address.country?.trim() ?? '',
    countryCode: address.countryCode?.trim() ?? '',
    stateCode: address.stateCode?.trim() ?? '',
    // Addresses saved before phones were collected use the account's number.
    phone: (address.phone ?? address.moNumber)?.trim() || fallbackPhone,
    ...pickGeoFields(address),
  };
}
