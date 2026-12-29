import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

import { rememberPasskey } from '../../../services/storage/passkeyStorage';
import { askToAdd, askToSignIn, saveAnswer, type Passkey } from '../api/passkeyApi';
import { PASSKEY_KNOWN_TEXT, passkeyProblem } from './passkeyProblem';

type Native = typeof import('react-native-passkeys');
type CreateOptions = Parameters<Native['create']>[0];
type GetOptions = Parameters<Native['get']>[0];
export type RegistrationResponseJSON = NonNullable<Awaited<ReturnType<Native['create']>>>;
export type AuthenticationResponseJSON = NonNullable<Awaited<ReturnType<Native['get']>>>;

/**
 * Whether this phone can use passkeys. Also false in an app built before they were added, which can receive
 * this code as an update, but not the native part.
 */
export function arePasskeysAvailable(): boolean {
  if (Platform.OS === 'web') {
    return false;
  }
  const native = requireOptionalNativeModule<{ isSupported: () => boolean }>('ReactNativePasskeys');
  return Boolean(native?.isSupported());
}

const warn = (error: unknown) => {
  if (__DEV__) {
    // "NotConfigured": the website's .well-known files don't name this app, or the phone hasn't read them yet.
    console.warn('Passkey:', error);
  }
};

/**
 * Asks for the fingerprint, face or PIN. Answers what the server checks, or null when they closed the sheet or
 * have none on this phone: both get NO_PASSKEY_HINT, as on the web.
 */
export async function pickPasskey(): Promise<{ response: AuthenticationResponseJSON; token: string } | null> {
  const { options, token } = await askToSignIn<GetOptions>();
  // Loaded here because the package throws on import when its native part is missing.
  const passkeys = await import('react-native-passkeys');
  try {
    const response = await passkeys.get(options);
    return response ? { response, token } : null;
  } catch (error) {
    const problem = passkeyProblem(error);
    if (problem === 'closed') {
      return null;
    }
    if (problem === 'none') {
      await rememberPasskey(false);
      return null;
    }
    warn(error);
    throw new Error("Your passkey didn't work. Please try again, or sign in with your email.");
  }
}

const deviceName = () => (Platform.OS === 'ios' ? (Platform.isPad ? 'iPad' : 'iPhone') : 'Android device');

/**
 * Adds one to the signed-in account, with the code we emailed. Answers all of them, or null when they closed the
 * phone's sheet: the same code can then be used again.
 */
export async function addPasskey(otp: string, otpToken: string): Promise<Passkey[] | null> {
  const { options, token } = await askToAdd<CreateOptions>(otp, otpToken);
  const passkeys = await import('react-native-passkeys');
  let response: RegistrationResponseJSON | null;
  try {
    response = await passkeys.create(options);
  } catch (error) {
    const problem = passkeyProblem(error);
    if (problem === 'closed') {
      return null;
    }
    if (problem === 'known') {
      await rememberPasskey(true);
      throw new Error(PASSKEY_KNOWN_TEXT);
    }
    warn(error);
    throw new Error("We couldn't add a passkey. Check that this phone has a screen lock, then try again.");
  }
  if (!response) {
    return null;
  }
  let saved: Passkey[];
  try {
    saved = await saveAnswer(response, token, deviceName());
  } catch (error) {
    if (passkeyProblem(error) !== 'known') {
      throw error;
    }
    await rememberPasskey(true);
    throw new Error(PASSKEY_KNOWN_TEXT);
  }
  await rememberPasskey(true);
  return saved;
}
