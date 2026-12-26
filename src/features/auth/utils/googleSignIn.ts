import { Platform, TurboModuleRegistry } from 'react-native';

import { env } from '../../../app/config/env';
import type { ProviderAccount } from '../types';
import { googleConfig } from './googleConfig';

/**
 * Whether to show "Continue with Google". Also false in an app built before Google sign-in was added:
 * it can receive this code as an update, but not the native part.
 */
export function isGoogleSignInAvailable(): boolean {
  return Boolean(googleConfig(Platform.OS, env) && TurboModuleRegistry.get('RNGoogleSignin'));
}

/** Lets the person pick a Google account. Answers it, or null when they closed the picker. */
export async function pickGoogleAccount(): Promise<ProviderAccount | null> {
  const config = googleConfig(Platform.OS, env);
  if (!config) {
    throw new Error("Google sign-in isn't available. Please sign in with your email.");
  }

  // Loaded here because the package throws on import when its native part is missing.
  const { GoogleSignin, isErrorWithCode, statusCodes } = await import(
    '@react-native-google-signin/google-signin'
  );
  try {
    GoogleSignin.configure(config);
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Otherwise Android reuses the last account without asking which one.
    await GoogleSignin.signOut();
    const response = await GoogleSignin.signIn();
    if (response.type !== 'success') {
      return null;
    }
    if (!response.data.idToken) {
      throw new Error('no ID token');
    }
    return { provider: 'Google', credential: response.data.idToken };
  } catch (error) {
    if (__DEV__) {
      // DEVELOPER_ERROR (10) means the package, SHA-1 or client ID doesn't match Google Cloud.
      console.warn('Google sign-in:', error);
    }
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.IN_PROGRESS) {
        return null;
      }
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error('Google sign-in needs Google Play services. Please sign in with your email.');
      }
    }
    throw new Error("Google sign-in didn't work. Please try again, or sign in with your email.");
  }
}
