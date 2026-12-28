import { formatDateInputValue, parseDateInputValue } from './dateInput';

/**
 * Dates of birth are stored as midnight where the person was, like the website does (SectionEditors there).
 * So they are read and written as local days: reading them in UTC shows Nigerians the day before.
 */

/** "2000-05-10" for the date field. */
export function birthDateForInput(stored?: string | null): string {
  const date = stored?.trim() ? new Date(stored) : null;
  return date && !Number.isNaN(date.getTime()) ? formatDateInputValue(date) : '';
}

/** What the server stores for "2000-05-10"; null when empty. */
export const birthDateToSave = (input: string): string | null => parseDateInputValue(input)?.toISOString() ?? null;
