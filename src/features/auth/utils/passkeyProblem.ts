/**
 * What went wrong when the phone was asked for a passkey. iPhone and Android say it in their own words:
 * a code such as ERR_USER_CANCELLED, or a message such as "UserCancelled".
 * 'known': this phone has one already. Android says InvalidStateError; iPhone (react-native-passkeys turns it into
 * ERR_UNKNOWN) keeps Apple's own description, "AuthorizationError error 1006" (matchedExcludedCredential).
 * The server answers PASSKEY_KNOWN when it was saved before.
 */
export function passkeyProblem(error: unknown): 'closed' | 'none' | 'known' | 'other' {
  const { code = '', message = '', data } = (error ?? {}) as {
    code?: string;
    message?: string;
    data?: { status?: unknown };
  };
  if (data?.status === 'PASSKEY_KNOWN') {
    return 'known';
  }
  const said = `${code} ${message}`.replace(/[\s_]/g, '').toLowerCase();
  if (said.includes('usercancel')) {
    return 'closed';
  }
  if (said.includes('nocredential')) {
    return 'none';
  }
  const known = ['invalidstateerror', 'authorizationerrorerror1006', 'matchedexcludedcredential'];
  return known.some((words) => said.includes(words)) ? 'known' : 'other';
}

/** Said when this phone has one already (web: lib/passkeys.js). */
export const PASSKEY_KNOWN_TEXT = 'This device already has a passkey for your account.';

/** Said under the passkey button when nothing was picked: the sheet was closed, or there is none (web: PasskeyButton.jsx). */
export const NO_PASSKEY_HINT = "No passkey was used. If you don't have one yet, sign in another way, then add one in My Account.";
