import type { DeliveryAddressListItem } from '../types/deliveryAddress';

export function formatDeliveryAddressLine(address: DeliveryAddressListItem): string {
  return [
    address.streetAddress,
    address.city,
    address.state,
    address.ZipCode ?? address.zipcode,
    address.country,
  ]
    .filter(Boolean)
    .join(', ');
}

const MIN_PHONE_DIGITS = 7;

export function isUsablePhone(phone?: string | null): boolean {
  return (phone ?? '').replace(/\D/g, '').length >= MIN_PHONE_DIGITS;
}

/** An address can be used for delivery if it, or the account, has a phone number. */
export function addressHasUsablePhone(
  address: DeliveryAddressListItem,
  account?: { phone?: string; moNumber?: string } | null,
): boolean {
  return (
    isUsablePhone(address.phone ?? address.moNumber) ||
    isUsablePhone(account?.phone ?? account?.moNumber)
  );
}

export function validateSavedAddressForm(values: {
  firstName: string;
  lastName: string;
  streetAddress: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone: string;
}): Partial<
  Record<'firstName' | 'lastName' | 'streetAddress' | 'city' | 'state' | 'zip' | 'country' | 'phone', string>
> {
  const errors: Partial<
    Record<'firstName' | 'lastName' | 'streetAddress' | 'city' | 'state' | 'zip' | 'country' | 'phone', string>
  > = {};

  if (!values.firstName.trim()) errors.firstName = 'Required';
  if (!values.lastName.trim()) errors.lastName = 'Required';
  if (!values.streetAddress.trim()) errors.streetAddress = 'Required';
  if (!values.city.trim()) errors.city = 'Required';
  if (!values.state.trim()) errors.state = 'Required';
  if (!values.zip.trim()) errors.zip = 'Required';
  if (!values.country.trim()) errors.country = 'Required';
  if (!values.phone.trim()) errors.phone = 'Required';
  else if (!isUsablePhone(values.phone)) errors.phone = 'Enter a valid phone number';

  return errors;
}
