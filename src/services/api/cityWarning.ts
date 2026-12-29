import { Alert } from 'react-native';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** The screen itself warns about the city: no alert. */
    cityWarningShown?: boolean;
  }
}

/** Time for the form's sheet to close: iOS drops an alert that opens while a sheet is closing. */
const AFTER_SHEET_MS = 700;

/** The app sends a guest's details again at checkout and payment: the same warning shows once. */
const shownToGuest = new Set<string>();

/**
 * An address was saved, but couriers may not know its city: the API's answer says so in `cityWarning`.
 * Shown here for every form that saves an address, and taken out of the record the screen keeps
 * (web: lib/cityWarning.js).
 */
export function showCityWarning(data: unknown, url?: string, alreadyShown = false): void {
  if (!data || typeof data !== 'object' || !('cityWarning' in data)) {
    return;
  }
  const record = data as { cityWarning?: unknown };
  const message = record.cityWarning;
  delete record.cityWarning;
  if (typeof message === 'string' && message && !alreadyShown) {
    if (url?.includes('/guest-user')) {
      if (shownToGuest.has(message)) {
        return;
      }
      shownToGuest.add(message);
    }
    setTimeout(() => Alert.alert('Check the City', message), AFTER_SHEET_MS);
  }
}
