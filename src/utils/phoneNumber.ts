/**
 * Phone numbers are kept in full: +2348031234567. People type them the local way (0803 123 4567), so
 * the country chosen in the same form says which code is missing. The website (lib/phoneNumber.js)
 * and the server (utils/phoneNumber.js) follow the same rules.
 */
import { Country } from 'country-state-city';
import {
  getCountryCallingCode,
  isSupportedCountry,
  parsePhoneNumberFromString,
  type CountryCode,
  type PhoneNumber,
} from 'libphonenumber-js/min';

import { resolveCountryCode } from '../features/checkout/utils/resolveAddressRegionCodes';
import type { SelectOption } from './regionOptions';

export const PHONE_ERROR = "This phone number isn't valid. Check the number and country code.";

/** "ng" or "Nigeria" -> "NG"; undefined when unknown. */
function phoneCountry(country?: string | null): CountryCode | undefined {
  const code = resolveCountryCode(country ?? '');
  return isSupportedCountry(code) ? code : undefined;
}

const dialCode = (country: string) => getCountryCallingCode(phoneCountry(country) ?? 'NG');

/** What was typed, read as a number of this country (or of its own, when it starts with + or 00). */
function readPhone(typed: string, country?: string | null): PhoneNumber | null {
  const number = parsePhoneNumberFromString(typed.trim().replace(/^00/, '+'), phoneCountry(country) ?? 'NG');
  return number?.isValid() ? number : null;
}

/** A saved number. Some were saved in full but without the "+". */
const readSavedPhone = (value?: string | null, country?: string | null) =>
  readPhone(value ?? '', country) ?? readPhone(`+${(value ?? '').replace(/\D/g, '')}`, country);

/** The whole number (+2348031234567), or "" when it isn't a complete one. */
export const completePhone = (value?: string | null, country?: string | null): string =>
  readSavedPhone(value, country)?.number ?? '';

/** For reading: +234 803 123 4567. An incomplete number is shown as it was saved. */
export const formatPhone = (value?: string | null, country?: string | null): string =>
  readSavedPhone(value, country)?.formatInternational() ?? (value ?? '').trim();

/** For editing an account: an old incomplete number may stay, so it never blocks changing something else. */
export function optionalPhoneError(value: string, country?: string | null, saved?: string | null): string | undefined {
  const phone = value.trim();
  return !phone || phone === (saved ?? '').trim() || completePhone(phone, country) ? undefined : PHONE_ERROR;
}

/* What PhoneField shows: the country whose code is in front, and the number as typed. */

export interface PhoneFieldState {
  iso2: string;
  typed: string;
}

/** Several countries share a code (+1, +44): stay on the one already chosen. */
const countryOf = (number: PhoneNumber, chosen: string): string =>
  dialCode(chosen) === number.countryCallingCode
    ? chosen
    : (number.country ??
      Country.getAllCountries().find(
        ({ isoCode }) => phoneCountry(isoCode) && dialCode(isoCode) === number.countryCallingCode,
      )?.isoCode ??
      chosen);

const shownAs = (number: PhoneNumber, chosen: string): PhoneFieldState => ({
  iso2: countryOf(number, chosen),
  typed: number.formatInternational().slice(number.countryCallingCode.length + 1).trim(),
});

export function phoneFieldState(value: string, country?: string | null): PhoneFieldState {
  const chosen = phoneCountry(country) ?? 'NG';
  const number = readSavedPhone(value, chosen);
  if (number) return shownAs(number, chosen);
  const digits = value.replace(/\D/g, '');
  const hasCode = value.trim().startsWith('+') && digits.startsWith(dialCode(chosen));
  return { iso2: chosen, typed: hasCode ? digits.slice(dialCode(chosen).length) : digits };
}

/** After typing. A full number that is pasted or filled in brings its own country. */
export function typePhone(text: string, iso2: string): PhoneFieldState {
  const typed = text.replace(/[^\d\s+]/g, '');
  const number = /^\s*(\+|00)/.test(typed) ? readPhone(typed, iso2) : null;
  return number ? shownAs(number, iso2) : { iso2, typed };
}

/** On leaving the field: 08031234567 becomes 803 123 4567, next to its +234. */
export function tidyPhone({ iso2, typed }: PhoneFieldState): PhoneFieldState {
  const number = readPhone(typed, iso2);
  return number ? shownAs(number, iso2) : { iso2, typed };
}

/** The form's country changed: the code follows, unless the number is already complete. */
export function followCountry(state: PhoneFieldState, country?: string | null): PhoneFieldState {
  const next = phoneCountry(country);
  return !next || readPhone(state.typed, state.iso2) ? state : { ...state, iso2: next };
}

/** The value a form keeps: in full however it was typed, "" when empty. */
export function phoneValue({ iso2, typed }: PhoneFieldState): string {
  const digits = typed.replace(/\D/g, '');
  if (!digits) return '';
  const partial = /^\s*(\+|00)/.test(typed) ? digits.replace(/^00/, '') : `${dialCode(iso2)}${digits}`;
  return readPhone(typed, iso2)?.number ?? `+${partial}`;
}

export const phoneCodeLabel = (iso2: string) => `+${dialCode(iso2)}`;

let codeOptions: SelectOption[] | undefined;
export function phoneCodeOptions(): SelectOption[] {
  codeOptions ??= Country.getAllCountries()
    .filter(({ isoCode }) => phoneCountry(isoCode))
    .map(({ isoCode, name, flag }) => ({ value: isoCode, label: `${flag} ${name} (+${dialCode(isoCode)})` }))
    .sort((left, right) => left.label.slice(left.label.indexOf(' ')).localeCompare(right.label.slice(right.label.indexOf(' '))));
  return codeOptions;
}
