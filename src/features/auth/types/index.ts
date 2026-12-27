import type { GeoFields } from '../../../utils/geoFields';

export type UserRole = 'customer' | 'seller' | 'affiliate' | 'admin';

/**
 * Fields confirmed from web OTP login usage.
 * TODO: Verify full backend user object after live API capture.
 */
export interface StoredUserProfile extends GeoFields {
  userRole?: UserRole;
  userId?: string;
  sellerId?: string;
  _id?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  country?: string;
  countryName?: string;
  Country?: string;
  countryCode?: string;
  stateCode?: string;
  streetAddress?: string;
  state?: string;
  city?: string;
  ZipCode?: string;
  zipcode?: string;
  phone?: string;
  moNumber?: string;
  gender?: string;
  DOB?: string;
  web3address?: string;
  networkType?: string;
  userProfile?: string;
  company?: string;
}

export interface AuthUser extends StoredUserProfile {
  accessToken: string;
}

export interface JwtPayload {
  role?: UserRole;
  fullAccess?: boolean;
  exp?: number;
}

export interface RequestOtpResponse {
  success: boolean;
  otpToken?: string;
  error?: string;
  message?: string;
}

export interface VerifyOtpResponse {
  success: boolean;
  user?: VerifyOtpUserPayload;
  message?: string;
}

/** The Google or Apple account someone picked. `credential` is the token that proves it. */
export interface ProviderAccount {
  provider: 'Google' | 'Apple';
  credential: string;
  /** Apple only: lets the server end Apple's side when the account is deleted. Works once, for five minutes. */
  code?: string;
  /** Apple only, and only the first time. */
  name?: { firstName: string; lastName: string };
}

/** Someone whose Google or Apple account has no AFOMA account yet. `hidden`: Apple keeps their own email private. */
export interface ProviderSignUp extends ProviderAccount {
  email: string;
  firstName: string;
  lastName: string;
  hidden: boolean;
}

/** An account being connected with an emailed code. `email`: they typed which AFOMA account it is. */
export interface ConnectingAccount extends ProviderAccount {
  email?: string;
}

/** POST /users/google and /users/apple */
export interface ProviderSignInResponse extends VerifyOtpResponse {
  status?: string;
  profile?: { email: string; firstName: string; lastName: string; hidden?: boolean };
  email?: string;
  otpToken?: string;
  credential?: string;
}

export type ProviderSignInResult =
  | { kind: 'signedIn'; user: VerifyOtpUserPayload }
  | { kind: 'newUser'; account: ProviderSignUp }
  | { kind: 'confirmEmail'; email: string; otpToken: string; account: ProviderAccount };

/**
 * Only fields read by the web app after OTP verify are typed here.
 * TODO: Extend after backend response verification.
 */
export interface VerifyOtpUserPayload extends StoredUserProfile {
  accessToken: string;
}

export interface AuthState {
  user: AuthUser | null;
  role: UserRole | null;
  fullAccess: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface AuthContextValue extends AuthState {
  requestOtp: (email: string) => Promise<{ otpToken: string }>;
  verifyOtp: (params: { otp: string; otpToken: string }) => Promise<void>;
  /** Signs in when it can (`signedIn`); otherwise says what is still needed. `afomaEmail`: the account to connect. */
  signInWithProvider: (account: ProviderAccount, afomaEmail?: string) => Promise<ProviderSignInResult>;
  /** False when they closed the phone's sheet. */
  signInWithPasskey: () => Promise<boolean>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  patchUserProfile: (patch: Partial<StoredUserProfile>) => Promise<void>;
}
