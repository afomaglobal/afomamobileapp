/** Coordinates captured from a Google Places suggestion (same field names as the web). */
export interface GeoFields {
  latitude?: number | null;
  longitude?: number | null;
  googlePlaceId?: string;
  /** While editing: the address the coordinates were found for. Never sent to the server. */
  geoSource?: GeoSource;
}

type GeoSource = GeoFields & Partial<Record<LocationKey, string>>;
type LocationKey = 'streetAddress' | 'city' | 'state' | 'country';

export const CLEARED_GEO = { latitude: null, longitude: null, googlePlaceId: '', geoSource: undefined };

/** Editing any of these by hand can mean the stored coordinates no longer describe the address. */
const LOCATION_KEYS: LocationKey[] = ['streetAddress', 'city', 'state', 'country'];

const plain = (value?: string) => (value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function pickGeoFields(source?: GeoFields | null): GeoFields {
  return {
    latitude: source?.latitude ?? null,
    longitude: source?.longitude ?? null,
    googlePlaceId: source?.googlePlaceId ?? '',
  };
}

/**
 * Changes one field. Coordinates stay while the address is still the one they were found for (a flat
 * number added, a gap filled), go when it isn't, and come back if the edit returns to it: while
 * "Flat 2, " is typed in front of "9 Akabogu Street" it reads "F9 Akabogu Street" for a moment.
 * Same rule as web `pointFor` in `lib/addressRules.js`.
 */
export function setAddressField<T extends object, K extends keyof T>(
  current: T,
  key: K,
  value: T[K],
): T {
  const next = { ...current, [key]: value };
  if (!LOCATION_KEYS.includes(key as LocationKey)) return next;

  const before = current as GeoSource & { geoSource?: GeoSource };
  const source = before.geoSource ?? (before.latitude != null ? before : undefined);
  if (!source) return { ...next, ...CLEARED_GEO };

  const after = next as Partial<Record<LocationKey, string>>;
  const kept =
    (!plain(source.streetAddress) || stillSameStreet(source.streetAddress ?? '', after.streetAddress ?? '')) &&
    (['city', 'state', 'country'] as const).every((k) => !plain(source[k]) || plain(source[k]) === plain(after[k]));
  const { streetAddress, city, state, country } = source;
  const geo = pickGeoFields(source);
  return {
    ...next,
    ...(kept ? geo : CLEARED_GEO),
    geoSource: { streetAddress, city, state, country, ...geo },
  };
}

export function setAddressRegion<T extends { country: string; state: string }>(
  current: T,
  region: { country: string; state: string; countryCode: string; stateCode: string },
): T {
  const isStale =
    current.country !== region.country ||
    (Boolean(current.state) && current.state !== region.state);
  return { ...current, ...region, ...(isStale ? CLEARED_GEO : null) };
}

/**
 * Does the edited street still describe the place picked from Google? Adding a flat or landmark
 * to it does; a different number or street doesn't. Same rule as web `lib/addressRules.js`.
 */
export function stillSameStreet(picked: string, edited: string): boolean {
  return ` ${plain(edited)} `.includes(` ${plain(picked)} `);
}

/** In Nigeria Google often knows the street but not the number, so it is easily left out. */
export const missesHouseNumber = (street: string) => Boolean(street.trim()) && !/\d/.test(street);

/** Drops validation errors for every field a picked suggestion just filled. */
export function omitKeys<T extends object>(source: T, keys: object): T {
  const next = { ...source };
  Object.keys(keys).forEach((key) => delete (next as Record<string, unknown>)[key]);
  return next;
}
