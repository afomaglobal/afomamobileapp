/** Coordinates captured from a Google Places suggestion (same field names as the web). */
export interface GeoFields {
  latitude?: number | null;
  longitude?: number | null;
  googlePlaceId?: string;
}

export const CLEARED_GEO = { latitude: null, longitude: null, googlePlaceId: '' };

/** Editing any of these by hand means the stored coordinates no longer describe the address. */
const LOCATION_KEYS = ['streetAddress', 'city', 'state', 'country'];

export function pickGeoFields(source?: GeoFields | null): GeoFields {
  return {
    latitude: source?.latitude ?? null,
    longitude: source?.longitude ?? null,
    googlePlaceId: source?.googlePlaceId ?? '',
  };
}

export function setAddressField<T extends object, K extends keyof T>(
  current: T,
  key: K,
  value: T[K],
): T {
  const fillsBlankState = key === 'state' && !current[key];
  const isStale =
    LOCATION_KEYS.includes(key as string) && current[key] !== value && !fillsBlankState;
  return { ...current, [key]: value, ...(isStale ? CLEARED_GEO : null) };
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

/** Drops validation errors for every field a picked suggestion just filled. */
export function omitKeys<T extends object>(source: T, keys: object): T {
  const next = { ...source };
  Object.keys(keys).forEach((key) => delete (next as Record<string, unknown>)[key]);
  return next;
}
