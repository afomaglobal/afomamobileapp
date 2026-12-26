import type { ProviderAccount, ProviderSignInResponse, ProviderSignInResult } from '../types';

/** What to do with the server's answer to POST /users/google or /users/apple. Throws when it is none of the known ones. */
export function readProviderAnswer(account: ProviderAccount, response: ProviderSignInResponse): ProviderSignInResult {
  const status = response.status?.replace(/^(GOOGLE|APPLE)_/, '');
  // For Apple the server gives one that lasts while they sign up.
  const next = { provider: account.provider, credential: response.credential || account.credential };
  if (response.success && response.user) {
    return { kind: 'signedIn', user: response.user };
  }
  if (status === 'NEW_USER' && response.profile) {
    const { profile } = response;
    return {
      kind: 'newUser',
      account: {
        ...next,
        email: profile.email,
        hidden: Boolean(profile.hidden),
        // Apple gives the name to the app, not to the server.
        firstName: profile.firstName || account.name?.firstName || '',
        lastName: profile.lastName || account.name?.lastName || '',
      },
    };
  }
  if (status === 'CONFIRM_EMAIL' && response.email && response.otpToken) {
    return { kind: 'confirmEmail', email: response.email, otpToken: response.otpToken, account: next };
  }
  throw new Error(
    response.message || `${account.provider} sign-in didn't work. Please try again, or sign in with your email.`,
  );
}

/** After sign-up: the email of the new account when it isn't the provider's, so the two get connected. */
export function otherEmail(account: { email: string }, typed: string): string | undefined {
  const email = typed.trim().toLowerCase();
  return email === account.email ? undefined : email;
}
