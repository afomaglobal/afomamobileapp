import type {
  RegistrationAccountType,
  RegistrationFormErrors,
  RegistrationFormValues,
} from '../types/registration';
import { completePhone } from '../../../utils/phoneNumber';
import { isValidEmail } from './validation';

const NAME_PATTERN = /^[a-zA-Z\s]+$/;

export function validateRegistrationForm(
  values: RegistrationFormValues,
  accountType: RegistrationAccountType,
): RegistrationFormErrors {
  const errors: RegistrationFormErrors = {};

  const firstName = values.firstName.trim();
  if (!firstName) {
    errors.firstName = 'Required';
  } else if (!NAME_PATTERN.test(firstName)) {
    errors.firstName = 'Only alphabets are allowed';
  }

  if (!values.lastName.trim()) {
    errors.lastName = 'Required';
  }

  const email = values.email.trim();
  if (!email) {
    errors.email = 'Required';
  } else if (!isValidEmail(email)) {
    errors.email = 'Invalid email address';
  }

  // Mailing address is not required at sign-up (App Store 5.1.1(v)); collected at checkout or in account settings.
  // Affiliates: the country decides the currency they are paid in.
  if (accountType !== 'buyer' && !values.country.trim()) {
    errors.country = 'Required';
  }

  if (accountType === 'affiliate') {
    if (!values.phone.trim()) {
      errors.phone = 'Required';
    } else if (!completePhone(values.phone, values.countryCode || values.country)) {
      errors.phone = 'Enter a complete WhatsApp number';
    }
    if (!values.adult) {
      errors.adult = 'You must be 18 or older to become an affiliate';
    }
  }

  if (!values.agree) {
    errors.agree = 'Required';
  }

  return errors;
}