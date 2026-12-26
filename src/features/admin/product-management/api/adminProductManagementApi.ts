import { privateApiFetchJson } from '../../../../services/api/privateApiFetch';
import { apiDelete, apiGet, apiPost, apiPut } from '../../../../services/api/request';
import type {
  AdminProductApprovalStatus,
  AdminProductDisapprovalReason,
  AdminProductVisibilityStatus,
} from '../types/adminProductOperations';
import type {
  AdminProductDetail,
  AdminProductListItem,
  AdminProductListQuery,
  AdminProductListResponse,
} from '../types/adminProductManagement';

function buildAdminProductListParams(query: AdminProductListQuery): Record<string, string | number> {
  const params: Record<string, string | number> = {
    page: query.page,
    limit: query.limit,
    // Adds the filter counts, and stock and reasons on each product.
    summary: 1,
  };

  if (query.view) {
    params.view = query.view;
  }

  if (query.search) {
    params.search = query.search;
  }

  if (query.group) {
    params.group = query.group;
  }

  return params;
}

/** GET /products — platform-wide admin product list (web parity). */
export async function getAdminProductList(
  query: AdminProductListQuery,
): Promise<AdminProductListResponse> {
  const response = await apiGet<AdminProductListResponse | AdminProductListItem[]>(
    '/products',
    { params: buildAdminProductListParams(query) },
    'Failed to load products',
  );

  if (Array.isArray(response)) {
    return {
      products: response,
      totalProducts: response.length,
      totalPages: 1,
    };
  }

  const products = Array.isArray(response.products) ? response.products : [];

  return {
    products,
    counts: response.counts,
    totalProducts: response.totalProducts ?? products.length,
    totalPages: response.totalPages ?? 1,
  };
}

/** GET /products/{productId} — admin product detail. Signed in, as only then the reply has a digital product's file. */
export async function getAdminProductById(productId: string): Promise<AdminProductDetail> {
  return privateApiFetchJson<AdminProductDetail>(
    `/products/${encodeURIComponent(productId)}`,
    undefined,
    'Failed to load product',
  );
}

/** GET /products/disapproval-reasons — reasons an admin can pick when disapproving. */
export async function getAdminProductDisapprovalReasons(): Promise<AdminProductDisapprovalReason[]> {
  const list = await apiGet<AdminProductDisapprovalReason[]>(
    '/products/disapproval-reasons',
    undefined,
    'Failed to load disapproval reasons',
  );
  return Array.isArray(list) ? list : [];
}

/**
 * PUT /products/status/{productId} — approval workflow only. Disapproving needs `reasons`
 * (reason ids); the seller is emailed with them.
 */
export async function updateAdminProductApprovalStatus(
  productId: string,
  productStatus: AdminProductApprovalStatus | string,
  reasons?: string[],
): Promise<void> {
  await apiPut<void>(
    `/products/status/${encodeURIComponent(productId)}`,
    productStatus === 'Disapproved' ? { productStatus, reasons: reasons ?? [] } : { productStatus },
    undefined,
    'Failed to update product approval status',
  );
}

/** POST /products/update-status — store visibility (single or bulk). */
export async function updateAdminProductsStoreVisibility(
  productIds: string[],
  status: AdminProductVisibilityStatus,
): Promise<void> {
  await apiPost<void>(
    '/products/update-status',
    { status, ids: productIds },
    undefined,
    'Failed to update product visibility',
  );
}

/** DELETE /products/{productId} */
export async function deleteAdminProduct(productId: string): Promise<void> {
  await apiDelete<void>(
    `/products/${encodeURIComponent(productId)}`,
    undefined,
    'Failed to delete product',
  );
}
