/**
 * Category hierarchy types. Display fields (image, overview, sortOrder) are admin-edited and
 * come from GET /products/live-categories; any of them may be missing.
 */
export interface Category {
  _id?: string;
  name?: string;
  slug?: string;
  /** Parent categories only: "product" (shop) or "service" (bookable services vertical). */
  vertical?: string;
  /** Absolute URL or storefront-relative path (resolve with resolveCategoryImageUri). */
  image?: string;
  /** Pictures to try in order, filled in by the category tree (see categoryPictures.ts). */
  pictures?: string[];
  imageAlt?: string;
  overviewTitle?: string;
  overviewText?: string;
  sortOrder?: number;
  productCount?: number;
}

export type CategoryListResponse = Category[];

/** Child category node from GET /products/live-categories. */
export type LiveChildCategory = Category;

/** Subcategory node from GET /products/live-categories. */
export interface LiveSubCategory extends Category {
  childCategories?: LiveChildCategory[];
}

/** Parent category node from GET /products/live-categories (already in display order). */
export interface LiveCategory extends Category {
  subCategories?: LiveSubCategory[];
}
