import type { StandardProductImageEntry } from '../../seller/products/types/standardProductForm';
import type { ServiceProductFormValues } from '../types/serviceProductForm';

/** What the AI listing filled in for a service: only the fields it wrote (web `withServiceListing`). */
export function serviceAiValues(data: {
  productName?: string;
  description?: string;
  metaTitle?: string;
  metaKeywords?: string;
  metaDesc?: string;
  categoryId?: string;
  subCategoryId?: string;
  suggestedDurationMinutes?: number;
  suggestedPriceType?: string;
  suggestedServiceLocation?: string;
}): Partial<ServiceProductFormValues> {
  const values: Partial<ServiceProductFormValues> = {};
  for (const key of ['productName', 'description', 'metaTitle', 'metaKeywords', 'metaDesc', 'categoryId', 'subCategoryId'] as const) {
    const text = data[key]?.trim();
    if (text) {
      values[key] = text;
    }
  }
  const minutes = Math.round(Number(data.suggestedDurationMinutes));
  if (minutes > 0) {
    values.durationMinutes = String(Math.max(15, minutes));
  }
  if (data.suggestedPriceType === 'fixed' || data.suggestedPriceType === 'from' || data.suggestedPriceType === 'custom_quote') {
    values.priceType = data.suggestedPriceType;
  }
  if (data.suggestedServiceLocation === 'at_salon' || data.suggestedServiceLocation === 'mobile' || data.suggestedServiceLocation === 'both') {
    values.serviceLocation = data.suggestedServiceLocation;
  }
  return values;
}

/** The form with what AI wrote put in; what it left empty stays. A new category keeps the subcategory only if AI gave none and the category is the same. */
export function withServiceAiValues(
  current: ServiceProductFormValues,
  ai: Partial<ServiceProductFormValues>,
): ServiceProductFormValues {
  const written = Object.fromEntries(
    Object.entries(ai).filter(([, value]) => value !== undefined && value !== ''),
  ) as Partial<ServiceProductFormValues>;
  const next = { ...current, ...written };
  if (written.categoryId) {
    next.subCategoryId =
      written.subCategoryId || (written.categoryId === current.categoryId ? current.subCategoryId : '');
  }
  return next;
}

/** Photos after AI: the current ones, then the new ones not already there (web `mergeImagePathAfterAiModal`). */
export function withServiceAiImages(
  current: StandardProductImageEntry[],
  added: StandardProductImageEntry[],
): StandardProductImageEntry[] {
  const known = new Set(current.map((entry) => entry.imageUrl ?? entry.localUri));
  return [...current, ...added.filter((entry) => !known.has(entry.imageUrl ?? entry.localUri))];
}

/**
 * The service categories only take service categories, and an older service can be in a product
 * category. Returns the category to use instead, or null when the chosen one is fine (or nothing
 * can be chosen yet). `moved`: the saved service was in a category that is not a service one.
 */
export function serviceCategoryFix(
  categoryIds: string[],
  chosen: string,
  savedCategoryId?: string,
): { categoryId: string; moved: boolean } | null {
  if (!categoryIds.length || (chosen && categoryIds.includes(chosen))) {
    return null;
  }
  const only = categoryIds.length === 1 ? categoryIds[0] : '';
  if (!chosen && !only) {
    return null;
  }
  return { categoryId: only, moved: Boolean(chosen) && chosen === savedCategoryId };
}

/** What the form holds, to tell whether the seller changed anything. */
export function serviceFormSnapshot(
  values: ServiceProductFormValues,
  images: StandardProductImageEntry[],
): string {
  return JSON.stringify({
    values,
    images: images.map((image) => [image.imageUrl ?? image.localUri ?? '', image.altText ?? '']),
  });
}
