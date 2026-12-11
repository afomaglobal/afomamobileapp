/** Google Places API (New) over REST — no native module, so it ships in an OTA update. */
import * as Application from 'expo-application';
import { Platform } from 'react-native';

import { env } from '../../app/config/env';
import type { PlaceDetails } from './parsePlaceToAddress';

const BASE_URL = 'https://places.googleapis.com/v1';
const LIVE_APP_ID = 'com.afomamarketplace.afomamobile';

/**
 * SHA-1 sent with each package, matching the key's Android restrictions in Google Cloud.
 * Each package/SHA-1 pair must match an entry there. These aren't secret: they're in every APK.
 */
const ANDROID_CERT_SHA1: Record<string, string> = {
  [LIVE_APP_ID]: '8B47D00D11193C01139A064B1D35A93088D880E6',
  [`${LIVE_APP_ID}.test`]: '4E8A90A11805F12591ED703B425582A68BD73F53',
};

export interface PlaceSuggestion {
  placeId: string;
  mainText: string;
  secondaryText: string;
}

interface AutocompleteResponse {
  suggestions?: Array<{
    placePrediction?: {
      placeId: string;
      text?: { text?: string };
      structuredFormat?: {
        mainText?: { text?: string };
        secondaryText?: { text?: string };
      };
    };
  }>;
}

/**
 * The Google keys are restricted per app, so each request has to say which app it is from.
 * The ID comes from the installed build, so it stays right in over-the-air updates. Expo Go
 * has its own ID, so it identifies as the test app.
 */
function resolveAppCredentials(): { key: string; headers: Record<string, string> } | null {
  const installedId = Application.applicationId;
  const appId = installedId?.startsWith(LIVE_APP_ID) ? installedId : `${LIVE_APP_ID}.test`;

  if (Platform.OS === 'ios') {
    const key = env.googlePlacesIosKey.trim();
    return key ? { key, headers: { 'X-Ios-Bundle-Identifier': appId } } : null;
  }

  if (Platform.OS === 'android') {
    const key = env.googlePlacesAndroidKey.trim();
    const cert = ANDROID_CERT_SHA1[appId] ?? ANDROID_CERT_SHA1[`${LIVE_APP_ID}.test`];
    return key && cert
      ? { key, headers: { 'X-Android-Package': appId, 'X-Android-Cert': cert } }
      : null;
  }

  return null;
}

export function hasPlacesApiKey(): boolean {
  return resolveAppCredentials() !== null;
}

/** Groups keystrokes and the final details call into one billed session. */
export function createPlacesSessionToken(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

async function placesFetch<T>(url: string, init: RequestInit): Promise<T> {
  const credentials = resolveAppCredentials();
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': credentials?.key ?? '',
      ...credentials?.headers,
      ...init.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`Places API ${response.status}: ${await response.text()}`);
  }

  return (await response.json()) as T;
}

export async function fetchPlaceSuggestions(params: {
  input: string;
  countryCode?: string;
  sessionToken: string;
  signal?: AbortSignal;
}): Promise<PlaceSuggestion[]> {
  const countryCode = params.countryCode?.trim().toLowerCase();
  const data = await placesFetch<AutocompleteResponse>(`${BASE_URL}/places:autocomplete`, {
    method: 'POST',
    signal: params.signal,
    body: JSON.stringify({
      input: params.input,
      sessionToken: params.sessionToken,
      // Same as web; Places API (New) allows at most 5 primary types.
      includedPrimaryTypes: ['street_address', 'premise', 'route', 'geocode', 'establishment'],
      ...(countryCode ? { includedRegionCodes: [countryCode] } : null),
    }),
  });

  return (data.suggestions ?? []).flatMap(({ placePrediction }) =>
    placePrediction
      ? [
          {
            placeId: placePrediction.placeId,
            mainText:
              placePrediction.structuredFormat?.mainText?.text ?? placePrediction.text?.text ?? '',
            secondaryText: placePrediction.structuredFormat?.secondaryText?.text ?? '',
          },
        ]
      : [],
  );
}

export async function fetchPlaceDetails(
  placeId: string,
  sessionToken: string,
): Promise<PlaceDetails> {
  return placesFetch<PlaceDetails>(
    `${BASE_URL}/places/${encodeURIComponent(placeId)}?sessionToken=${encodeURIComponent(sessionToken)}`,
    {
      method: 'GET',
      headers: { 'X-Goog-FieldMask': 'id,formattedAddress,location,addressComponents' },
    },
  );
}
