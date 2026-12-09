import {
  ensureCategoryTreeLoaded,
  getCachedParentCategories,
} from '../../../services/cache/categoryTreeCache';
import type { Category } from '../../../services/types/category';
import { fetchServiceVerticals } from '../api/servicesApi';
import type { ServiceVertical } from '../types/service';

/**
 * Service verticals (parent categories that list bookable services, not physical products) are
 * identified by the API — the category's `vertical` field ("service") or the
 * GET /services/verticals list — never by slug, so admins can rename them freely.
 */
const SERVICE_VERTICAL = 'service';

/** Ids and slugs of service verticals learned from GET /services/verticals. */
const knownServiceVerticalIds = new Set<string>();
const knownServiceVerticalSlugs = new Set<string>();

type CategoryLike = Pick<Category, '_id' | 'slug' | 'vertical'>;

function normalizeSlug(slug: string | undefined | null): string {
  return (slug ?? '').trim().toLowerCase();
}

/** Records the service verticals returned by GET /services/verticals. */
export function rememberServiceVerticals(verticals: ServiceVertical[]): void {
  for (const vertical of verticals) {
    if (vertical._id) knownServiceVerticalIds.add(vertical._id);
    const slug = normalizeSlug(vertical.slug);
    if (slug) knownServiceVerticalSlugs.add(slug);
  }
}

export function isServiceVerticalCategory(category: CategoryLike | null | undefined): boolean {
  if (!category) {
    return false;
  }

  if (category.vertical) {
    return category.vertical === SERVICE_VERTICAL;
  }

  // Payloads without `vertical`: match what GET /services/verticals reported.
  if (category._id && knownServiceVerticalIds.has(category._id)) {
    return true;
  }
  const slug = normalizeSlug(category.slug);
  return slug.length > 0 && knownServiceVerticalSlugs.has(slug);
}

/** True when this parent category (from the tree cache) is a service vertical. */
export function isServiceListingForParentCategory(category: CategoryLike | null | undefined): boolean {
  return isServiceVerticalCategory(category);
}

export function isServiceCategoryListing(category: CategoryLike | null | undefined): boolean {
  return isServiceVerticalCategory(category);
}

/**
 * Slug of the vertical the services hub opens by default: the first service vertical in the
 * API's category order. Undefined when the marketplace has no service vertical.
 */
export async function resolveDefaultServiceVerticalSlug(): Promise<string | undefined> {
  try {
    await ensureCategoryTreeLoaded();
  } catch {
    // Fall through to GET /services/verticals.
  }

  const fromTree = getCachedParentCategories().find(
    (category) => category.vertical === SERVICE_VERTICAL && category.slug,
  );
  if (fromTree?.slug) {
    return fromTree.slug;
  }

  const verticals = await fetchServiceVerticals();
  rememberServiceVerticals(verticals);
  return verticals.find((vertical) => vertical.slug)?.slug;
}
