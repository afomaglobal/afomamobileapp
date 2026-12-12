import { apiDelete, apiGet, apiPost, apiPut } from '../../../../services/api/request';
import type {
  AdminCategoryLevel,
  AdminCategoryPayload,
  AdminCategoryReassignTarget,
  AdminCategoryUsage,
  AdminChildCategory,
  AdminParentCategory,
  AdminSubCategory,
} from '../types/adminCategories';

/**
 * Admin category management (same endpoints as the web admin, lib/adminCategoryApi.js).
 * Lists are read raw: admins see every category, including ones hidden from the shop app.
 */

const BASE: Record<AdminCategoryLevel, string> = {
  parent: '/categories',
  sub: '/sub-categories',
  child: '/child-category',
};

function asList<T>(data: unknown): T[] {
  return Array.isArray(data) ? (data as T[]) : [];
}

export interface AdminCategoryLists {
  parents: AdminParentCategory[];
  subs: AdminSubCategory[];
  children: AdminChildCategory[];
}

export async function getAdminCategoryLists(): Promise<AdminCategoryLists> {
  const [parents, subs, children] = await Promise.all([
    apiGet<unknown>(BASE.parent, undefined, 'Failed to load categories'),
    apiGet<unknown>(BASE.sub, undefined, 'Failed to load subcategories'),
    apiGet<unknown>(BASE.child, undefined, 'Failed to load child categories'),
  ]);
  return {
    parents: asList<AdminParentCategory>(parents),
    subs: asList<AdminSubCategory>(subs),
    children: asList<AdminChildCategory>(children),
  };
}

/** POST /categories | /sub-categories | /child-category */
export async function createAdminCategory(
  level: AdminCategoryLevel,
  payload: AdminCategoryPayload,
): Promise<unknown> {
  return apiPost<unknown>(BASE[level], payload, undefined, 'Could not create the category');
}

/** PUT /{level}/:id */
export async function updateAdminCategory(
  level: AdminCategoryLevel,
  id: string,
  payload: AdminCategoryPayload,
): Promise<unknown> {
  return apiPut<unknown>(
    `${BASE[level]}/${encodeURIComponent(id)}`,
    payload,
    undefined,
    'Could not save the category',
  );
}

/** GET /{level}/:id/usage — product and subcategory counts. */
export async function getAdminCategoryUsage(
  level: AdminCategoryLevel,
  id: string,
): Promise<AdminCategoryUsage> {
  const data = await apiGet<AdminCategoryUsage>(
    `${BASE[level]}/${encodeURIComponent(id)}/usage`,
    undefined,
    'Could not check how the category is used',
  );
  return data ?? {};
}

/**
 * DELETE /{level}/:id. When the category still has products, `reassignProductsTo` says where
 * they move; without it the backend answers 409 REQUIRES_PRODUCT_REASSIGNMENT.
 */
export async function deleteAdminCategory(
  level: AdminCategoryLevel,
  id: string,
  reassignProductsTo?: AdminCategoryReassignTarget,
): Promise<unknown> {
  return apiDelete<unknown>(
    `${BASE[level]}/${encodeURIComponent(id)}`,
    { data: reassignProductsTo ? { reassignProductsTo } : {} },
    'Could not delete the category',
  );
}

/** POST /sub-categories/:id/reparent — products follow to the new parent. */
export async function moveAdminSubCategory(id: string, newParentId: string): Promise<unknown> {
  return apiPost<unknown>(
    `${BASE.sub}/${encodeURIComponent(id)}/reparent`,
    { newParentId },
    undefined,
    'Could not move the subcategory',
  );
}

/** POST /child-category/:id/reparent — products follow to the new subcategory. */
export async function moveAdminChildCategory(
  id: string,
  newSubCategoryId: string,
): Promise<unknown> {
  return apiPost<unknown>(
    `${BASE.child}/${encodeURIComponent(id)}/reparent`,
    { newSubCategoryId },
    undefined,
    'Could not move the child category',
  );
}
