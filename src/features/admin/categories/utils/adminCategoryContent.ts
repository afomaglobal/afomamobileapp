import { ApiError } from '../../../../services/api/errors';
import type {
  AdminCategoryFormValues,
  AdminCategoryLevel,
  AdminCategoryOption,
  AdminCategoryPayload,
  AdminCategoryReassignTarget,
  AdminCategoryRecord,
  AdminCategoryTreeParent,
  AdminCategoryVertical,
  AdminChildCategory,
  AdminParentCategory,
  AdminSubCategory,
} from '../types/adminCategories';
import type { AdminCategoryLists } from '../api/adminCategoriesApi';

/** Same storefront fields and payload rules as the web admin (CategoryContentFields.jsx). */
const STRING_FIELDS = [
  'metaTitle',
  'metaDescription',
  'seoTitle',
  'seoDescription',
  'ogImage',
  'ogImageAlt',
  'h1',
  'intro',
  'h2',
  'image',
  'imageAlt',
  'overviewTitle',
  'overviewText',
] as const;

type StringField = (typeof STRING_FIELDS)[number];

/** Lowercase, hyphen-separated slug ("Women's Perfumes" → "womens-perfumes"). */
export function normalizeCategorySlug(value: unknown, trimEdges = true): string {
  let s = String(value ?? '')
    .toLowerCase()
    .replace(/&/g, '-and-')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-');
  if (trimEdges) {
    s = s.replace(/^-+|-+$/g, '');
  }
  return s;
}

export function categoryFormValues(record?: AdminCategoryRecord | null): AdminCategoryFormValues {
  const r = (record ?? {}) as Partial<AdminCategoryRecord>;
  const values = {
    name: r.name ?? '',
    slug: r.slug ?? '',
    sortOrder:
      r.sortOrder === null || r.sortOrder === undefined ? '' : String(r.sortOrder),
    faqs: Array.isArray(r.faqs)
      ? r.faqs.map((f) => ({ question: f?.question ?? '', answer: f?.answer ?? '' }))
      : [],
  } as AdminCategoryFormValues;
  STRING_FIELDS.forEach((key: StringField) => {
    values[key] = String(r[key] ?? '');
  });
  return values;
}

/**
 * Request body. On edit, empty strings are sent so an admin can clear a field; on create they
 * are left out. An empty slug is never sent (create: backend makes one from the name; edit: slug
 * stays). `previousSlugs` is backend-managed and never sent.
 */
export function buildCategoryPayload(
  values: AdminCategoryFormValues,
  mode: 'add' | 'edit',
): AdminCategoryPayload {
  const isEdit = mode === 'edit';
  const payload: AdminCategoryPayload = { name: values.name.trim() };

  const slug = normalizeCategorySlug(values.slug);
  if (slug) {
    payload.slug = slug;
  }

  STRING_FIELDS.forEach((key) => {
    const v = String(values[key] ?? '').trim();
    if (v || isEdit) {
      payload[key] = v;
    }
  });

  const rawOrder = String(values.sortOrder ?? '').trim();
  const order = rawOrder === '' ? null : Number(rawOrder);
  if (order !== null && Number.isFinite(order)) {
    payload.sortOrder = order;
  } else if (isEdit) {
    payload.sortOrder = null;
  }

  const faqs = (values.faqs ?? [])
    .map((f) => ({ question: f.question.trim(), answer: f.answer.trim() }))
    .filter((f) => f.question || f.answer);
  if (faqs.length || isEdit) {
    payload.faqs = faqs;
  }

  return payload;
}

/** Field errors keyed by field name; empty object when the form can be saved. */
export function validateCategoryForm(values: AdminCategoryFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!values.name.trim()) {
    errors.name = 'Name is required';
  }
  const rawOrder = values.sortOrder.trim();
  if (rawOrder && !Number.isFinite(Number(rawOrder))) {
    errors.sortOrder = 'Sort order must be a number';
  }
  return errors;
}

/** "service" for bookable-service categories, "product" for everything else (incl. legacy rows). */
export function categoryVertical(category?: { vertical?: string } | null): AdminCategoryVertical {
  return category?.vertical === 'service' ? 'service' : 'product';
}

function refId(ref: unknown): string {
  if (ref && typeof ref === 'object') {
    return String((ref as { _id?: string })._id ?? '');
  }
  return ref ? String(ref) : '';
}

export function subParentId(sub: AdminSubCategory): string {
  return refId(sub.parent);
}

export function childSubId(child: AdminChildCategory): string {
  return refId(child.SubCategory);
}

function byName(a: { name?: string }, b: { name?: string }): number {
  return (a.name ?? '').localeCompare(b.name ?? '');
}

/** Parents in menu order: sortOrder first (lower first), then the rest by name. */
function byMenuOrder(a: AdminParentCategory, b: AdminParentCategory): number {
  const ao = typeof a.sortOrder === 'number' ? a.sortOrder : null;
  const bo = typeof b.sortOrder === 'number' ? b.sortOrder : null;
  if (ao !== null && bo !== null && ao !== bo) {
    return ao - bo;
  }
  if (ao !== null && bo === null) {
    return -1;
  }
  if (ao === null && bo !== null) {
    return 1;
  }
  return byName(a, b);
}

/** One vertical's tree: its parents, their subcategories and their child categories. */
export function buildCategoryTree(
  lists: AdminCategoryLists,
  vertical: AdminCategoryVertical,
): AdminCategoryTreeParent[] {
  const parents = lists.parents
    .filter((p) => categoryVertical(p) === vertical)
    .sort(byMenuOrder);
  const subsByParent = new Map<string, AdminSubCategory[]>();
  lists.subs.forEach((sub) => {
    const pid = subParentId(sub);
    subsByParent.set(pid, [...(subsByParent.get(pid) ?? []), sub]);
  });
  const childrenBySub = new Map<string, AdminChildCategory[]>();
  lists.children.forEach((child) => {
    const sid = childSubId(child);
    childrenBySub.set(sid, [...(childrenBySub.get(sid) ?? []), child]);
  });

  return parents.map((parent) => ({
    record: parent,
    subs: [...(subsByParent.get(parent._id) ?? [])].sort(byName).map((sub) => ({
      record: sub,
      children: [...(childrenBySub.get(sub._id) ?? [])].sort(byName),
    })),
  }));
}

function matches(record: { name?: string; slug?: string }, q: string): boolean {
  return (
    (record.name ?? '').toLowerCase().includes(q) || (record.slug ?? '').toLowerCase().includes(q)
  );
}

/**
 * Search by name or slug at any level. A matching parent keeps its whole tree; otherwise only
 * the matching subcategories (whole) and the subcategories with a matching child are kept.
 */
export function filterCategoryTree(
  tree: AdminCategoryTreeParent[],
  query: string,
): AdminCategoryTreeParent[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return tree;
  }
  const result: AdminCategoryTreeParent[] = [];
  tree.forEach((parent) => {
    if (matches(parent.record, q)) {
      result.push(parent);
      return;
    }
    const subs = parent.subs
      .map((sub) => {
        if (matches(sub.record, q)) {
          return sub;
        }
        const children = sub.children.filter((child) => matches(child, q));
        return children.length ? { ...sub, children } : null;
      })
      .filter((sub): sub is NonNullable<typeof sub> => sub !== null);
    if (subs.length) {
      result.push({ ...parent, subs });
    }
  });
  return result;
}

export function parentOptions(
  tree: AdminCategoryTreeParent[],
  excludeId?: string,
): AdminCategoryOption[] {
  return tree
    .filter((p) => p.record._id !== excludeId)
    .map((p) => ({ value: p.record._id, label: p.record.name ?? 'Unnamed' }));
}

/** Every subcategory of the tree, labelled with its parent ("Rings (Jewellery)"). */
export function subOptions(
  tree: AdminCategoryTreeParent[],
  excludeId?: string,
): AdminCategoryOption[] {
  return tree.flatMap((p) =>
    p.subs
      .filter((s) => s.record._id !== excludeId)
      .map((s) => ({
        value: s.record._id,
        label: `${s.record.name ?? 'Unnamed'} (${p.record.name ?? 'Unnamed'})`,
      })),
  );
}

export function subOptionsForParent(
  tree: AdminCategoryTreeParent[],
  parentId: string,
  excludeId?: string,
): AdminCategoryOption[] {
  const parent = tree.find((p) => p.record._id === parentId);
  return (parent?.subs ?? [])
    .filter((s) => s.record._id !== excludeId)
    .map((s) => ({ value: s.record._id, label: s.record.name ?? 'Unnamed' }));
}

export function childOptionsForSub(
  tree: AdminCategoryTreeParent[],
  subId: string,
  excludeId?: string,
): AdminCategoryOption[] {
  for (const parent of tree) {
    const sub = parent.subs.find((s) => s.record._id === subId);
    if (sub) {
      return sub.children
        .filter((c) => c._id !== excludeId)
        .map((c) => ({ value: c._id, label: c.name ?? 'Unnamed' }));
    }
  }
  return [];
}

/**
 * The backend only accepts a target that reaches the deleted level: a deleted parent needs a
 * new parent, a subcategory a new subcategory, a child category a new child category.
 */
export function isReassignTargetComplete(
  level: AdminCategoryLevel,
  target: AdminCategoryReassignTarget,
): boolean {
  if (level === 'child') {
    return Boolean(target.childCategoryId);
  }
  if (level === 'sub') {
    return Boolean(target.subCategoryId);
  }
  return Boolean(target.categoryId);
}

export function isReassignConflict(error: unknown): boolean {
  return error instanceof ApiError && error.data?.code === 'REQUIRES_PRODUCT_REASSIGNMENT';
}

export const LEVEL_LABEL: Record<AdminCategoryLevel, string> = {
  parent: 'category',
  sub: 'subcategory',
  child: 'child category',
};
