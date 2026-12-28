import { AppState } from 'react-native';

import type { SubCategoryBrowserSection } from '../../features/categories/types/subCategoryBrowser';
import {
  getCategoryRouteId,
  getNavigableCategories,
} from '../../features/categories/utils/categoryNavigation';
import {
  categoryPictures,
  subCategoryPictures,
  type ProductPhotos,
} from '../../features/categories/utils/categoryPictures';
import {
  getCategories,
  getChildCategories,
  getLiveCategories,
  getSubCategories,
} from '../api/categoriesApi';
import { getErrorMessage } from '../api/errors';
import { getSubCategoryPhotos } from '../api/productsApi';
import type { Category, LiveCategory } from '../types/category';
import { getCategorySectionsCache, setCategorySectionsCache } from './screenCache';

type RawCategory = Category & {
  SubCategoryName?: string;
  ChildCategoryName?: string;
  parentCategory?: string | { _id?: string };
  parent?: string | { _id?: string };
  SubCategory?: string | { _id?: string };
};

let parentCategories: Category[] = [];
let subCategoriesByParentId = new Map<string, Category[]>();
let childCategoriesBySubCategoryId = new Map<string, Category[]>();
let sectionsByParentId = new Map<string, SubCategoryBrowserSection[]>();
let productPhotos: ProductPhotos = new Map();
let loadPromise: Promise<void> | null = null;
let lastLoadError: string | null = null;
/** When the tree last loaded; admin edits (images, names, order) show once it is reloaded. */
let loadedAt = 0;

/** Reload categories when older than this, so admin changes reach the app like the website. */
const CATEGORY_TREE_MAX_AGE_MS = 5 * 60 * 1000;

const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((listener) => listener());
}

function normalizeArray(data: unknown): RawCategory[] {
  return Array.isArray(data) ? (data as RawCategory[]) : [];
}

/** Keeps the fields the app uses, including admin-edited display fields (image, order...). */
function normalizeCategory(raw: RawCategory): Category {
  const category: Category = {
    _id: raw._id,
    slug: raw.slug,
    name: raw.name ?? raw.SubCategoryName ?? raw.ChildCategoryName,
  };
  for (const key of [
    'vertical',
    'image',
    'imageAlt',
    'overviewTitle',
    'overviewText',
  ] as const) {
    const value = raw[key];
    if (typeof value === 'string' && value.trim() !== '') {
      category[key] = value;
    }
  }
  if (typeof raw.sortOrder === 'number' && Number.isFinite(raw.sortOrder)) {
    category.sortOrder = raw.sortOrder;
  }
  if (typeof raw.productCount === 'number') {
    category.productCount = raw.productCount;
  }
  return category;
}

function getLinkedParentId(raw: RawCategory, forChildCategory = false): string | undefined {
  const link = forChildCategory
    ? raw.SubCategory ?? raw.parentCategory ?? raw.parent
    : raw.parent ?? raw.parentCategory;

  if (!link) {
    return undefined;
  }

  if (typeof link === 'string') {
    return link;
  }

  return link._id;
}

function buildSectionsForParent(parentId: string): SubCategoryBrowserSection[] {
  const subCategories = getNavigableCategories(subCategoriesByParentId.get(parentId) ?? []);

  return subCategories
    .map((subCategory) => {
      const subCategoryId = getCategoryRouteId(subCategory);
      if (!subCategoryId) {
        return null;
      }

      return {
        subCategory,
        childCategories: getNavigableCategories(
          childCategoriesBySubCategoryId.get(subCategoryId) ?? [],
        ),
      };
    })
    .filter((section): section is SubCategoryBrowserSection => section !== null);
}

const slugOf = (category: Category): string => String(category.slug ?? '').toLowerCase();

/**
 * Shoppers only see categories, subcategories and child categories that have live products
 * (slug paths from GET /products/live-categories, e.g. "category/sub/child"). Only used with
 * an older backend that returns paths without the category tree.
 * Seller listing forms load categories separately and still see every category.
 */
function keepOnlyLiveCategories(livePaths: Set<string>): void {
  const parentSlugById = new Map<string, string>();
  for (const parent of parentCategories) {
    const id = getCategoryRouteId(parent);
    if (id) parentSlugById.set(id, slugOf(parent));
  }
  parentCategories = parentCategories.filter((parent) => livePaths.has(slugOf(parent)));

  const subPathById = new Map<string, string>();
  for (const [parentId, subs] of subCategoriesByParentId) {
    const parentSlug = parentSlugById.get(parentId);
    const live = parentSlug
      ? subs.filter((sub) => {
          const path = `${parentSlug}/${slugOf(sub)}`;
          if (!livePaths.has(path)) return false;
          const subId = getCategoryRouteId(sub);
          if (subId) subPathById.set(subId, path);
          return true;
        })
      : [];
    subCategoriesByParentId.set(parentId, live);
  }

  for (const [subId, children] of childCategoriesBySubCategoryId) {
    const subPath = subPathById.get(subId);
    childCategoriesBySubCategoryId.set(
      subId,
      subPath ? children.filter((child) => livePaths.has(`${subPath}/${slugOf(child)}`)) : [],
    );
  }
}

function resetTree(): void {
  parentCategories = [];
  subCategoriesByParentId = new Map();
  childCategoriesBySubCategoryId = new Map();
  sectionsByParentId = new Map();
}

/**
 * Builds the shopper tree straight from GET /products/live-categories: ids, names, images and
 * order all come from the API (already sorted by admin sortOrder, then name), so nothing depends
 * on category slugs.
 */
function loadFromLiveTree(categories: LiveCategory[]): void {
  resetTree();
  for (const liveCategory of categories) {
    const { subCategories, ...parentRaw } = liveCategory;
    const parent = normalizeCategory(parentRaw);
    const parentId = getCategoryRouteId(parent);
    if (!parentId) {
      continue;
    }
    parentCategories.push(parent);

    const subs: Category[] = [];
    for (const liveSub of subCategories ?? []) {
      const { childCategories, ...subRaw } = liveSub;
      const subCategory = normalizeCategory(subRaw);
      const subCategoryId = getCategoryRouteId(subCategory);
      if (!subCategoryId) {
        continue;
      }
      subs.push(subCategory);
      childCategoriesBySubCategoryId.set(
        subCategoryId,
        (childCategories ?? []).map((child) => normalizeCategory(child)),
      );
    }
    subCategoriesByParentId.set(parentId, subs);
  }
}

/** Older backend: full category lists, optionally filtered by live slug paths. */
async function loadFromCategoryLists(livePaths: Set<string> | null): Promise<void> {
  const [parentsRaw, subCategoriesRaw, childCategoriesRaw] = await Promise.all([
    getCategories(),
    getSubCategories(),
    getChildCategories(),
  ]);

  resetTree();
  parentCategories = getNavigableCategories(
    normalizeArray(parentsRaw).map((item) => normalizeCategory(item)),
  );

  for (const raw of normalizeArray(subCategoriesRaw)) {
    const parentId = getLinkedParentId(raw);
    const subCategory = normalizeCategory(raw);
    const subCategoryId = getCategoryRouteId(subCategory);

    if (!parentId || !subCategoryId) {
      continue;
    }

    const existing = subCategoriesByParentId.get(parentId) ?? [];
    existing.push(subCategory);
    subCategoriesByParentId.set(parentId, existing);
  }

  for (const raw of normalizeArray(childCategoriesRaw)) {
    const subCategoryId = getLinkedParentId(raw, true);
    const childCategory = normalizeCategory(raw);
    const childCategoryId = getCategoryRouteId(childCategory);

    if (!subCategoryId || !childCategoryId) {
      continue;
    }

    const existing = childCategoriesBySubCategoryId.get(subCategoryId) ?? [];
    existing.push(childCategory);
    childCategoriesBySubCategoryId.set(subCategoryId, existing);
  }

  if (livePaths) {
    keepOnlyLiveCategories(livePaths);
  }
}

/** Gives every category and subcategory its pictures. New objects, so the screens draw again. */
function addPictures(): void {
  parentCategories = parentCategories.map((parent) => {
    const parentId = getCategoryRouteId(parent) ?? '';
    const subs = (subCategoriesByParentId.get(parentId) ?? []).map((sub) => ({
      ...sub,
      pictures: subCategoryPictures(sub, productPhotos),
    }));
    subCategoriesByParentId.set(parentId, subs);
    return { ...parent, pictures: categoryPictures(parent, subs, productPhotos) };
  });
  cacheSections();
}

/** Product photos for categories without a picture. Loaded after the tree, which never waits for them. */
async function loadProductPhotos(): Promise<void> {
  try {
    productPhotos = await getSubCategoryPhotos();
  } catch {
    // Keep the photos already loaded.
    return;
  }
  addPictures();
  notifyListeners();
}

async function loadCategoryTree(): Promise<void> {
  const live = await getLiveCategories();

  // Every node of the current backend's tree carries an _id; route by id, never by slug.
  if (live?.categories && live.categories.every((category) => Boolean(category._id))) {
    loadFromLiveTree(live.categories);
  } else {
    await loadFromCategoryLists(live?.paths ?? null);
  }

  addPictures();
  lastLoadError = null;
}

function cacheSections(): void {
  for (const parent of parentCategories) {
    const parentId = getCategoryRouteId(parent);
    if (!parentId) {
      continue;
    }

    const sections = buildSectionsForParent(parentId);
    sectionsByParentId.set(parentId, sections);
    setCategorySectionsCache(parentId, sections);
  }
}

export function isCategoryTreeLoaded(): boolean {
  return parentCategories.length > 0;
}

export function getCategoryTreeLoadError(): string | null {
  return lastLoadError;
}

export function subscribeCategoryTree(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function prefetchCategoryTree(): void {
  void ensureCategoryTreeLoaded();
}

export async function ensureCategoryTreeLoaded(): Promise<void> {
  // Stale: reload. The old tree stays on screen until the new one replaces it.
  if (loadPromise && loadedAt && Date.now() - loadedAt > CATEGORY_TREE_MAX_AGE_MS) {
    loadPromise = null;
  }
  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    try {
      await loadCategoryTree();
      loadedAt = Date.now();
      notifyListeners();
      void loadProductPhotos();
    } catch (err) {
      lastLoadError = getErrorMessage(err, 'Failed to load categories');
      notifyListeners();
      loadPromise = null;
      throw err;
    }
  })();

  return loadPromise;
}

/** Coming back to the app reloads categories that are out of date (screens update via listeners). */
AppState.addEventListener('change', (state) => {
  if (state === 'active' && loadedAt && Date.now() - loadedAt > CATEGORY_TREE_MAX_AGE_MS) {
    ensureCategoryTreeLoaded().catch(() => {
      // Keep showing the categories already loaded.
    });
  }
});

export function getCachedParentCategories(): Category[] {
  return parentCategories;
}

export function getCachedSubCategoriesByParent(parentId: string): Category[] {
  return getNavigableCategories(subCategoriesByParentId.get(parentId) ?? []);
}

export function getCachedChildCategoriesBySubCategory(subCategoryId: string): Category[] {
  return getNavigableCategories(childCategoriesBySubCategoryId.get(subCategoryId) ?? []);
}

export function getCachedCategorySections(parentId: string): SubCategoryBrowserSection[] {
  return sectionsByParentId.get(parentId) ?? getCategorySectionsCache(parentId) ?? [];
}
