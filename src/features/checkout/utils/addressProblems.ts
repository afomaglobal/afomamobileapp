/** In the order the forms show them. */
const LABELS = {
  name: 'full name',
  firstName: 'first name',
  lastName: 'last name',
  email: 'email address',
  country: 'country',
  streetAddress: 'street address',
  city: 'city',
  state: 'state',
  zip: 'postal code',
  phone: 'phone number',
} as const;

/** "Please check: city, phone number." for next to the Save button, as the field can be scrolled out of view. */
export function addressProblemsText(errors?: Partial<Record<string, string>>): string {
  const names = Object.entries(LABELS)
    .filter(([field]) => errors?.[field])
    .map(([, label]) => label);
  return names.length ? `Please check: ${names.join(', ')}.` : '';
}
