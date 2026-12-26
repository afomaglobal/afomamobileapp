interface GoogleClientIds {
  googleWebClientId: string;
  googleIosClientId: string;
}

/**
 * Client IDs for this phone, or null when Google sign-in is off here. Android has no ID of its own to
 * pass: Google recognises the app by its package and signing key, and the token is made for the web ID.
 */
export function googleConfig(
  platform: string,
  ids: GoogleClientIds,
): { webClientId: string; iosClientId?: string } | null {
  const webClientId = ids.googleWebClientId.trim();
  const iosClientId = ids.googleIosClientId.trim();
  if (!webClientId) return null;
  if (platform === 'android') return { webClientId };
  if (platform === 'ios' && iosClientId) return { webClientId, iosClientId };
  return null;
}
