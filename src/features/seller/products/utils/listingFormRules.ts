/**
 * Small rules the product forms share with the website (lib/productForm.js, lib/productOptions.js,
 * lib/normalizeDiscountCode.js, lib/sellerProductListingCurrency.js).
 */

/** New listings are priced in naira. */
export const NEW_LISTING_CURRENCY = 'ngn';

/** A listing saved without a currency has its price in CAD. */
export function savedListingCurrency(currency?: string | null): string {
  return String(currency ?? '').trim().toLowerCase() || 'cad';
}

/**
 * Currencies the seller may pick: none for a new listing (always NGN); for a saved listing in
 * another currency, keep it or move it to NGN.
 */
export function listingCurrencyChoices(
  savedCurrency?: string | null,
): Array<{ label: string; value: string }> | null {
  if (savedCurrency == null) {
    return null;
  }
  const saved = savedListingCurrency(savedCurrency);
  if (saved === NEW_LISTING_CURRENCY) {
    return null;
  }
  return [saved, NEW_LISTING_CURRENCY].map((code) => ({ label: code.toUpperCase(), value: code }));
}

/** The discount as the server takes it: a percentage above 0 and up to 100, or '' for none. */
export function normalizeDiscountCode(value?: string | number | null): string {
  const cleaned = String(value ?? '').replace(/,/g, '').trim();
  if (!cleaned || !/^[0-9]+(\.[0-9]+)?$/.test(cleaned)) {
    return '';
  }
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 100 ? String(parsed) : '';
}

/** The discount is optional; when given it is a number from 1 to 100. */
export function discountCodeError(value: string): string | undefined {
  if (!value.trim()) {
    return undefined;
  }
  return normalizeDiscountCode(value) ? undefined : 'Type a number from 1 to 100';
}

/** Saved options say "InStock" / "OutOffStock"; the picker uses "In Stock" / "Out of Stock". */
export function normalizeVariationInventory(value?: unknown): string {
  const text = String(value ?? '').replace(/\s+/g, '').toLowerCase();
  if (!text) {
    return '';
  }
  return text.startsWith('out') ? 'Out of Stock' : 'In Stock';
}

/**
 * An option's photo is one of the product's: the main one when none was chosen or its own was
 * taken off. An older option can have a photo that was never on the listing: it stays.
 */
export function variationPhoto(
  rowImage: string,
  productImageUrls: string[],
  savedVariationImages: string[] = [],
): string {
  const image = rowImage.trim();
  if (image && (productImageUrls.includes(image) || savedVariationImages.includes(image))) {
    return image;
  }
  return productImageUrls[0] ?? '';
}

/** Index of an earlier row with the same choices as `rows[index]`, or -1. */
export function duplicateVariationIndex(
  rows: Array<Record<string, unknown>>,
  index: number,
  attributes: string[],
): number {
  if (!attributes.length) {
    return -1;
  }
  const key = (row: Record<string, unknown>) =>
    attributes.map((name) => String(row[name] ?? '').trim().toLowerCase());
  const own = key(rows[index]);
  if (own.some((value) => !value)) {
    return -1;
  }
  return rows.findIndex(
    (row, other) => other < index && key(row).every((value, i) => value === own[i]),
  );
}

export const DUPLICATE_VARIATION_MESSAGE = 'You already have this attribute. Change one of its choices.';

/** What the seller sees in a form, to tell whether anything changed since it was opened or saved. */
export function listingFormSnapshot(
  values: object,
  images: Array<{ imageUrl?: string; localUri?: string; altText?: string }>,
): string {
  return JSON.stringify({
    values,
    images: images.map((image) => [image.imageUrl ?? image.localUri ?? '', image.altText ?? '']),
  });
}

/** The reasons an admin gave, in the order they were picked; unknown ids are left out. */
export function refusalReasons<T extends { id: string }>(ids: string[], reasons: T[]): T[] {
  return ids
    .map((id) => reasons.find((reason) => reason.id === id))
    .filter((reason): reason is T => Boolean(reason));
}

/** Keywords alone are enough when there are no photos: at least 3 characters (backend rule). */
export const AI_LISTING_MIN_KEYWORDS_LENGTH = 3;

/** Photos only, keywords only (no photos), or photos with keywords (web ProductImageAiModal). */
export function aiListingMode(
  photoCount: number,
  keywords: string,
  minImages: number,
): 'photos' | 'keywords' | null {
  if (photoCount === 0) {
    return keywords.trim().length >= AI_LISTING_MIN_KEYWORDS_LENGTH ? 'keywords' : null;
  }
  return photoCount >= minImages ? 'photos' : null;
}
