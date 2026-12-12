import { getCategories, getSubCategoriesByParent } from '../../../../services/api/categoriesApi';
import {
  fetchServiceVerticalBySlug,
  fetchServiceVerticals,
} from '../../../services/api/servicesApi';
import type { Category } from '../../../../services/types/category';
import { createEmptyCustomizableProductForm } from '../../../seller/products/types/customizableProductForm';
import { createEmptyDownloadableProductForm } from '../../../seller/products/types/downloadableProductForm';
import { createEmptyServiceProductForm } from '../../../services/types/serviceProductForm';
import { createEmptyStandardProductForm } from '../../../seller/products/types/standardProductForm';
import type {
  AdminProductAiListingResponse,
  AdminProductAiListingType,
  AdminProductAiPrefill,
} from '../types/adminProductAiPrefill';
import type { StandardProductImageEntry } from '../../../seller/products/types/standardProductForm';

function normalizeName(value?: string): string {
  return value?.trim().toLowerCase().replace(/\s+/g, ' ') ?? '';
}

function findCategoryByName<T extends { name?: string }>(categories: T[], name?: string): T | undefined {
  const target = normalizeName(name);
  if (!target) {
    return undefined;
  }

  return categories.find((category) => {
    const categoryName = normalizeName(category.name);
    return categoryName === target || categoryName.includes(target) || target.includes(categoryName);
  });
}

export async function resolveAdminAiListingCategoryIds(
  categoryName?: string,
  subcategoryName?: string,
  apiCategoryId?: string,
  apiSubCategoryId?: string,
): Promise<{ categoryId: string; subCategoryId: string }> {
  if (apiCategoryId?.trim() && apiSubCategoryId?.trim()) {
    return {
      categoryId: apiCategoryId.trim(),
      subCategoryId: apiSubCategoryId.trim(),
    };
  }

  const parents = await getCategories();
  // Shop categories only: a service category can share a product category's name.
  const parentList = Array.isArray(parents)
    ? parents.filter((category) => category?.vertical !== 'service')
    : [];
  const parent = findCategoryByName(parentList, categoryName);

  if (!parent?._id) {
    return { categoryId: '', subCategoryId: '' };
  }

  const subs = await getSubCategoriesByParent(parent._id);
  const sub = findCategoryByName(subs, subcategoryName);

  return {
    categoryId: parent._id,
    subCategoryId: sub?._id?.trim() ?? '',
  };
}

/** Word overlap fallback: "Hair & Hair Accessories" → "Hair Services". */
function findCategoryByWord<T extends { name?: string }>(categories: T[], name?: string): T | undefined {
  const words = new Set(
    normalizeName(name)
      .split(/[^a-z]+/)
      .filter((w) => w.length > 3 && w !== 'services' && w !== 'service'),
  );
  if (!words.size) return undefined;
  return categories.find((c) =>
    normalizeName(c.name)
      .split(/[^a-z]+/)
      .some((w) => words.has(w)),
  );
}

/**
 * Services must use service categories (Category.vertical === "service"). Shop and service
 * categories can share a name ("Beauty & Personal Care"), so matching the AI's names against the
 * shop list put services under shop sub categories, and their pages 404'd.
 */
export async function resolveServiceAiListingCategoryIds(
  categoryName?: string,
  subcategoryName?: string,
  apiCategoryId?: string,
  apiSubCategoryId?: string,
): Promise<{ categoryId: string; subCategoryId: string }> {
  const empty = { categoryId: '', subCategoryId: '' };
  const verticals = (await fetchServiceVerticals().catch(() => [])).filter((v) => v._id && v.slug);
  if (!verticals.length) return empty;

  const parent =
    verticals.find((v) => v._id === apiCategoryId?.trim()) ??
    findCategoryByName(verticals, categoryName) ??
    (verticals.length === 1 ? verticals[0] : undefined);
  if (!parent?._id || !parent.slug) return empty;

  const detail = await fetchServiceVerticalBySlug(parent.slug).catch(() => null);
  const subs = (detail?.subcategories ?? []).filter((s) => s._id);
  const sub =
    subs.find((s) => s._id === apiSubCategoryId?.trim()) ??
    findCategoryByName(subs, subcategoryName) ??
    findCategoryByWord(subs, subcategoryName);

  return { categoryId: parent._id, subCategoryId: sub?._id?.trim() ?? '' };
}

function extractCommodityCode(data: AdminProductAiListingResponse): string {
  if (typeof data.hsCode === 'string') {
    return data.hsCode.replace(/\D/g, '').slice(0, 10);
  }

  if (data.hsCode?.code != null) {
    return String(data.hsCode.code).replace(/\D/g, '').slice(0, 10);
  }

  return data.commodityCode?.trim() ?? '';
}

function sharedAiFormFields(data: AdminProductAiListingResponse) {
  return {
    productName: data.product_title?.trim() ?? '',
    description: data.product_description?.trim() ?? '',
    metaDesc: data.meta_description?.trim() ?? '',
    metaKeywords: data.meta_keywords?.trim() ?? '',
    metaTitle: data.meta_title?.trim() ?? '',
    commodityCode: extractCommodityCode(data),
  };
}

export async function buildAdminProductAiPrefill(
  productType: AdminProductAiListingType,
  data: AdminProductAiListingResponse,
  images: StandardProductImageEntry[],
  sellerId?: string,
): Promise<AdminProductAiPrefill | null> {
  if (!data.product_title?.trim()) {
    return null;
  }

  const resolveCategoryIds =
    productType === 'Service' ? resolveServiceAiListingCategoryIds : resolveAdminAiListingCategoryIds;
  const { categoryId, subCategoryId } = await resolveCategoryIds(
    data.category,
    data.subcategory,
    data.category_id,
    data.subcategory_id,
  );

  const shared = {
    ...sharedAiFormFields(data),
    categoryId,
    subCategoryId,
    childCategoryId: '',
  };

  if (productType === 'Standard') {
    return {
      productType,
      sellerId,
      images,
      categoryHint: data.category,
      subcategoryHint: data.subcategory,
      standardValues: {
        ...createEmptyStandardProductForm(),
        ...shared,
        inventory: 'InStock',
      },
    };
  }

  if (productType === 'Downloadable') {
    return {
      productType,
      sellerId,
      images,
      categoryHint: data.category,
      subcategoryHint: data.subcategory,
      downloadableValues: {
        ...createEmptyDownloadableProductForm(),
        ...shared,
        inventory: 'InStock',
      },
    };
  }

  if (productType === 'Service') {
    const priceType =
      data.suggestedPriceType === 'from' ||
      data.suggestedPriceType === 'custom_quote' ||
      data.suggestedPriceType === 'fixed'
        ? data.suggestedPriceType
        : 'fixed';
    const serviceLocation =
      data.suggestedServiceLocation === 'mobile' ||
      data.suggestedServiceLocation === 'both' ||
      data.suggestedServiceLocation === 'at_salon'
        ? data.suggestedServiceLocation
        : 'at_salon';

    return {
      productType,
      sellerId,
      images,
      categoryHint: data.category,
      subcategoryHint: data.subcategory,
      serviceValues: {
        ...createEmptyServiceProductForm(),
        ...shared,
        durationMinutes: String(
          Math.max(15, Number(data.suggestedDurationMinutes) || 60),
        ),
        priceType,
        serviceLocation,
      },
    };
  }

  return {
    productType: 'Customizable',
    sellerId,
    images,
    categoryHint: data.category,
    subcategoryHint: data.subcategory,
    customizableValues: {
      ...createEmptyCustomizableProductForm(),
      ...shared,
    },
  };
}
