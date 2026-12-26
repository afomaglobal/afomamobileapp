import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

import { env } from '../../../app/config/env';
import type { ProviderAccount } from '../types';

/**
 * Whether to show "Continue with Apple": iPhone only. Also false in an app built before it was added,
 * which can receive this code as an update, but not the native part.
 */
export function isAppleSignInAvailable(): boolean {
  return Platform.OS === 'ios' && env.appleSignIn && Boolean(requireOptionalNativeModule('ExpoAppleAuthentication'));
}

/** Shows Apple's sheet. Answers the account, or null when they closed it. */
export async function pickAppleAccount(): Promise<ProviderAccount | null> {
  const Apple = await import('expo-apple-authentication');
  try {
    const { identityToken, authorizationCode, fullName } = await Apple.signInAsync({
      requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL],
    });
    if (!identityToken) {
      throw new Error('no identity token');
    }
    return {
      provider: 'Apple',
      credential: identityToken,
      code: authorizationCode ?? undefined,
      // Given only the very first time.
      name: { firstName: fullName?.givenName ?? '', lastName: fullName?.familyName ?? '' },
    };
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') {
      return null;
    }
    if (__DEV__) {
      console.warn('Apple sign-in:', error);
    }
    throw new Error("Apple sign-in didn't work. Please try again, or sign in with your email.");
  }
}
