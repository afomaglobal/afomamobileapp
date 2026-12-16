import { COUNTRY_TIMEZONES } from './countryTimezones';

/** Set by PricingProvider: the account's country once signed in, the visitor's (by IP) before that. */
let viewerCountry = '';
export function setViewerCountry(country: string | undefined): void {
  viewerCountry = country?.trim().toLowerCase() ?? '';
}

/**
 * The timezone to show times in (same rule as web `lib/viewerTimezone.js`). It follows the same
 * country as prices. The phone only decides inside a country with several timezones, or while the
 * country isn't known.
 */
export function viewerTimezone(): string {
  const device = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  const zones = COUNTRY_TIMEZONES[viewerCountry]?.split(' ');
  return !zones || zones.includes(device) ? device : zones[0];
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timeZone || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** A moment as { date: '2027-01-20', time: '10:00' } in the viewer's timezone. */
export function viewerDateTime(when: string | number | undefined): { date: string; time: string } {
  const at = new Date(when ?? NaN);
  if (Number.isNaN(at.getTime())) {
    return { date: '', time: '' };
  }
  const [day, month, year, hour, minute] = formatterFor(viewerTimezone()).format(at).match(/\d+/g) ?? [];
  return { date: `${year}-${month}-${day}`, time: `${hour}:${minute}` };
}
