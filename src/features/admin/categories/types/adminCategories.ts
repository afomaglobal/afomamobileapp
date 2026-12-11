/** Product (shop) and service categories are separate trees; they never share parents. */
export type AdminCategoryVertical = 'product' | 'service';

export type AdminCategoryLevel = 'parent' | 'sub' | 'child';

export interface AdminCategoryFaq {
  question?: string;
  answer?: string;
}

/** Storefront fields shared by parent, sub and child categories (web admin parity). */
export interface AdminCategoryContent {
  slug?: string;
  previousSlugs?: string[];
  metaTitle?: string;
  metaDescription?: string;
  seoTitle?: string;
  seoDescription?: string;
  ogImage?: string;
  ogImageAlt?: string;
  h1?: string;
  intro?: string;
  h2?: string;
  image?: string;
  imageAlt?: string;
  overviewTitle?: string;
  overviewText?: string;
  sortOrder?: number | null;
  faqs?: AdminCategoryFaq[];
}

export interface AdminParentCategory extends AdminCategoryContent {
  _id: string;
  name?: string;
  vertical?: string;
}

export interface AdminSubCategory extends AdminCategoryContent {
  _id: string;
  name?: string;
  /** Populated parent from GET /sub-categories, or a bare id. */
  parent?: string | { _id?: string; name?: string } | null;
}

export interface AdminChildCategory extends AdminCategoryContent {
  _id: string;
  name?: string;
  SubCategory?: string | { _id?: string; name?: string } | null;
}

export type AdminCategoryRecord = AdminParentCategory | AdminSubCategory | AdminChildCategory;

export interface AdminCategoryUsage {
  productCount?: number;
  subCategoryCount?: number;
  childCategoryCount?: number;
  directProductCount?: number;
  childProductCount?: number;
}

/** Where products of a deleted category go. The backend fills in the levels above. */
export interface AdminCategoryReassignTarget {
  categoryId?: string;
  subCategoryId?: string;
  childCategoryId?: string;
}

export interface AdminCategoryFormValues {
  name: string;
  slug: string;
  metaTitle: string;
  metaDescription: string;
  seoTitle: string;
  seoDescription: string;
  ogImage: string;
  ogImageAlt: string;
  h1: string;
  intro: string;
  h2: string;
  image: string;
  imageAlt: string;
  overviewTitle: string;
  overviewText: string;
  sortOrder: string;
  faqs: Array<{ question: string; answer: string }>;
}

export type AdminCategoryPayload = Record<string, unknown>;

export interface AdminCategoryTreeChild {
  record: AdminChildCategory;
}

export interface AdminCategoryTreeSub {
  record: AdminSubCategory;
  children: AdminChildCategory[];
}

export interface AdminCategoryTreeParent {
  record: AdminParentCategory;
  subs: AdminCategoryTreeSub[];
}

export interface AdminCategoryOption {
  value: string;
  label: string;
}
