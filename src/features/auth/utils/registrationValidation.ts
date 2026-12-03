import { requiresReferralMember } from '../constants/registrationOptions';
import type {
  RegistrationAccountType,
  RegistrationFormErrors,
  RegistrationFormValues,
} from '../types/registration';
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
  if (accountType === 'seller' && !values.country.trim()) {
    errors.country = 'Required';
  }

  // Referral is optional at sign-up (App Store 5.1.1(v)); member is required only when they pick a referral type.
  if (requiresReferralMember(values.referralSource) && !values.referralId.trim()) {
    errors.referralId =
      values.referralSource === 'referred_by_seller'
        ? 'Select the seller who referred you'
        : 'Select the buyer who referred you';
  }

  if (!values.agree) {
    errors.agree = 'Required';
  }

  return errors;
}