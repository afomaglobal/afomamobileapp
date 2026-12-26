import type { GoogleSignInResponse, GoogleSignInResult } from '../types';

const FAILED = "Google sign-in didn't work. Please try again, or sign in with your email.";

/** What to do with the server's answer to POST /users/google. Throws when it is none of the known ones. */
export function readGoogleAnswer(response: GoogleSignInResponse): GoogleSignInResult {
  if (response.success && response.user) {
    return { kind: 'signedIn', user: response.user };
  }
  if (response.status === 'GOOGLE_NEW_USER' && response.profile) {
    return { kind: 'newUser', profile: response.profile };
  }
  if (response.status === 'GOOGLE_CONFIRM_EMAIL' && response.email && response.otpToken) {
    return { kind: 'confirmEmail', email: response.email, otpToken: response.otpToken };
  }
  throw new Error(response.message || FAILED);
}

/** After sign-up, Google can sign them in only when the account was made with Google's email. */
export function isGoogleEmail(google: { email: string } | undefined, email: string): boolean {
  return Boolean(google && google.email === email.trim().toLowerCase());
}
