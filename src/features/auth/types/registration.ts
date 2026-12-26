export type RegistrationAccountType = 'buyer' | 'seller' | 'affiliate';

export interface RegistrationFormValues {
  firstName: string;
  lastName: string;
  email: string;
  /** Optional: without one they sign in with an emailed code. */
  password: string;
  streetAddress: string;
  city: string;
  country: string;
  state: string;
  countryCode: string;
  stateCode: string;
  zipCode: string;
  /** New sellers: the code of the affiliate who invited them. */
  affiliateCode: string;
  /** Affiliates: 18 or older. */
  adult: boolean;
  agree: boolean;
}

export type RegistrationFormField = keyof RegistrationFormValues;

export type RegistrationFormErrors = Partial<Record<RegistrationFormField, string>>;

export function createEmptyRegistrationFormValues(): RegistrationFormValues {
  return {
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    streetAddress: '',
    city: '',
    country: '',
    state: '',
    countryCode: '',
    stateCode: '',
    zipCode: '',
    affiliateCode: '',
    adult: false,
    agree: false,
  };
}
