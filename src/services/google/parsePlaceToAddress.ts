/** Port of web `lib/googleMaps/parsePlaceToAddress.js` for the Places API (New) REST response. */
import { State } from 'country-state-city';

import { findCountryByName } from '../../utils/regionOptions';

export interface PlaceDetails {
  id?: string;
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  addressComponents?: Array<{ longText?: string; shortText?: string; types?: string[] }>;
}

export interface PlaceAddress {
  streetAddress: string;
  city: string;
  state: string;
  stateCode: string;
  country: string;
  countryCode: string;
  postalCode: string;
  latitude: number | null;
  longitude: number | null;
  googlePlaceId: string;
}

function normalizeName(value: string): string {
  return value.trim().replace(/\s+state$/i, '').trim();
}

export function parsePlaceToAddress(place: PlaceDetails): PlaceAddress {
  const components = place.addressComponents ?? [];
  const find = (type: string) => components.find((c) => c.types?.includes(type));
  const long = (type: string) => find(type)?.longText ?? '';
  const short = (type: string) => find(type)?.shortText ?? '';
  const formattedAddress = place.formattedAddress ?? '';
  const formattedParts = formattedAddress.split(',').map((p) => p.trim()).filter(Boolean);

  const streetAddress =
    [long('subpremise'), long('street_number'), long('route')].filter(Boolean).join(', ') ||
    formattedParts[0] ||
    '';

  const countryCode = short('country').toUpperCase();
  // Names must match the app's country/state pickers (country-state-city).
  const country = findCountryByName(countryCode)?.name ?? long('country');

  const googleState = normalizeName(long('administrative_area_level_1'));
  const googleStateCode = short('administrative_area_level_1');
  const states = countryCode ? State.getStatesOfCountry(countryCode) : [];
  const stateKey = googleState.toLowerCase();
  const stateMatch = stateKey
    ? states.find((s) => normalizeName(s.name).toLowerCase() === stateKey) ??
      states.find((s) => s.isoCode === googleStateCode) ??
      states.find((s) => s.name.toLowerCase().includes(stateKey))
    : undefined;

  // When state and locality share a name (common in NG, e.g. Lagos), prefer the finer area.
  const locality = normalizeName(long('locality') || long('postal_town'));
  const finer = [
    'sublocality_level_1',
    'sublocality',
    'neighborhood',
    'administrative_area_level_2',
    'administrative_area_level_3',
  ]
    .map((type) => normalizeName(long(type)))
    .filter(Boolean);

  let city = finer.find((name) => name.toLowerCase() !== stateKey) || locality || finer[0] || '';

  if (stateKey && city.toLowerCase() === stateKey) {
    const stateIndex = formattedParts.findIndex((p) => normalizeName(p).toLowerCase() === stateKey);
    const previous = stateIndex > 0 ? normalizeName(formattedParts[stateIndex - 1]) : '';
    if (previous && previous.toLowerCase() !== stateKey) {
      city = previous;
    }
  }

  return {
    streetAddress,
    city,
    state: stateMatch?.name ?? googleState,
    stateCode: stateMatch?.isoCode ?? googleStateCode,
    country,
    countryCode,
    postalCode: long('postal_code'),
    latitude: place.location?.latitude ?? null,
    longitude: place.location?.longitude ?? null,
    googlePlaceId: place.id ?? '',
  };
}
