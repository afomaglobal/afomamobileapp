/** Normalize line breaks from textarea entry or pasted HTML breaks. */
export function formatPlainMultilineText(raw: string | undefined | null): string {
  if (!raw?.trim()) return '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .trimEnd();
}