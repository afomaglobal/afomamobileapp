/**
 * What "Edit with AI" may change on a listing that already exists: only the fields the AI
 * actually wrote. Empty answers (for example a category it could not match) and the stock
 * state are left as the seller had them. A new listing takes everything, as before.
 */
export function aiValuesForForm<T extends object>(values: Partial<T>, isEditMode: boolean): Partial<T> {
  if (!isEditMode) {
    return values;
  }
  const kept: Partial<T> = {};
  for (const [key, value] of Object.entries(values) as [keyof T, T[keyof T]][]) {
    if (key === 'inventory') continue;
    if (typeof value === 'string' && value.trim() === '') continue;
    if (value === undefined || value === null) continue;
    kept[key] = value;
  }
  return kept;
}
