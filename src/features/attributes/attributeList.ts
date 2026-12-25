/** Attribute names (Size, Colour…): the rules and words of the list. Same as the website (lib/attributes.js). */
export const MAX_NAME = 40;

export interface AttributeRow {
  name: string;
  /** The place in the saved list, which can hold blanks: renaming goes by it. */
  index: number;
}

export const cleanName = (value: unknown): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
const same = (a: string, b: string) => cleanName(a).toLowerCase() === cleanName(b).toLowerCase();

export function attributeRows(names: Array<string | null>, search = ''): AttributeRow[] {
  const words = cleanName(search).toLowerCase();
  return names.flatMap((name, index) =>
    name && cleanName(name) && cleanName(name).toLowerCase().includes(words) ? [{ name, index }] : [],
  );
}

/** Why a name can't be saved, or ''. reserved: AFOMA's own names. renaming: the row being renamed. */
export function nameProblem(
  value: string,
  rows: AttributeRow[],
  reserved: string[] = [],
  renaming: AttributeRow | null = null,
): string {
  const name = cleanName(value);
  if (!name) return 'Enter a name.';
  if (name.length > MAX_NAME) return `Keep it to ${MAX_NAME} characters.`;
  if (rows.some((row) => row.index !== renaming?.index && same(row.name, name))) {
    return `“${name}” is already in your list.`;
  }
  if (reserved.some((other) => same(other, name))) return `“${name}” is already available from AFOMA.`;
  return '';
}

export const attributeCount = (count: number): string => (count === 1 ? '1 attribute' : `${count} attributes`);
