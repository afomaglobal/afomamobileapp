/** Port of web `lib/googleMaps/parsePlaceToAddress.js` for the Places API (New) REST response. */
import { State } from 'country-state-city';

import { findCountryByName } from '../../utils/regionOptions';

export interface PlaceDetails {
  id?: string;
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  types?: string[];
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
  /** Clears what an earlier pick left in the form (see `setAddressField`). */
  geoSource: undefined;
  /** A whole area (neighbourhood, town, state): it still needs a street. */
  isArea: boolean;
}

function normalizeName(value: string): string {
  return value.trim().replace(/\s+state$/i, '').trim();
}

const AREA_TYPES = [
  'neighborhood', 'sublocality', 'sublocality_level_1', 'sublocality_level_2', 'locality', 'postal_town', 'postal_code',
  'colloquial_area', 'administrative_area_level_1', 'administrative_area_level_2', 'administrative_area_level_3', 'country',
];
/** "FG4X+2J Lagos": Google's code for a place without a street. Not something a driver can use. */
const PLUS_CODE = /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}\b/i;

/** `name`: the suggestion's title, e.g. an estate or mall that isn't in the address itself. */
export function parsePlaceToAddress(place: PlaceDetails, name = ''): PlaceAddress {
  const types = place.types ?? [];
  const components = place.addressComponents ?? [];
  const find = (type: string) => components.find((c) => c.types?.includes(type));
  const long = (type: string) => find(type)?.longText ?? '';
  const short = (type: string) => find(type)?.shortText ?? '';
  const formattedAddress = place.formattedAddress ?? '';
  const formattedParts = formattedAddress.split(',').map((p) => p.trim()).filter(Boolean);

  // "44 Allen Avenue", with a flat or unit first: "Flat 2, 44 Allen Avenue".
  const numberAndRoute = [long('street_number'), long('route')].filter(Boolean).join(' ');
  let streetAddress =
    [long('subpremise'), numberAndRoute].filter(Boolean).join(', ') || formattedParts[0] || '';
  if (PLUS_CODE.test(streetAddress)) streetAddress = '';

  const isArea = !long('route') && types.some((type) => AREA_TYPES.includes(type));
  const isStreet = types.some((type) =>
    ['street_address', 'route', 'intersection', 'subpremise'].includes(type),
  );
  const title = name.trim();
  if (title && !isStreet && !(types.includes('premise') && long('street_number')) && !PLUS_CODE.test(title)) {
    // "Ikeja City Mall, 174 Obafemi Awolowo Way": the name is what the driver looks for.
    const known = streetAddress.toLowerCase().includes(title.toLowerCase());
    if (!known) streetAddress = long('route') ? `${title}, ${streetAddress}` : title;
  }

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

  // The town itself (e.g. Onitsha) is the city; the finer area only when the town has the state's name.
  let city =
    (locality.toLowerCase() !== stateKey ? locality : '') ||
    finer.find((part) => part.toLowerCase() !== stateKey) ||
    locality ||
    finer[0] ||
    '';

  if (stateKey && city.toLowerCase() === stateKey) {
    const stateIndex = formattedParts.findIndex((p) => normalizeName(p).toLowerCase() === stateKey);
    const previous = stateIndex > 0 ? normalizeName(formattedParts[stateIndex - 1]) : '';
    if (previous && previous.toLowerCase() !== stateKey) {
      city = previous;
    }
  }

  // Picked just "Lagos" or "Ikeja": that is already the city or state, the street is still to come.
  const sameAs = (part: string) => normalizeName(part).toLowerCase() === normalizeName(streetAddress).toLowerCase();
  if (isArea && [city, googleState, country].some(sameAs)) streetAddress = '';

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
    // Without a place id the server looks for the full address once the street is typed.
    googlePlaceId: isArea ? '' : place.id ?? '',
    geoSource: undefined,
    isArea,
  };
}
