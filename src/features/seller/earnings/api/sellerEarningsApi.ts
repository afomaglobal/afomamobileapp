import { apiGet } from '../../../../services/api/request';
import type {
  SellerCommissionsQuery,
  SellerCommissionsResponse,
} from '../types/sellerEarning';

/**
 * GET /commission/seller/{sellerId}
 *
 * One page of earnings, one row per order, with counts. Uses sellerId (not userId).
 */
export async function getSellerCommissionsPage(
  sellerId: string,
  query: SellerCommissionsQuery = {},
): Promise<SellerCommissionsResponse> {
  const params: Record<string, string> = { view: 'payouts', summary: '1' };

  if (query.page != null) {
    params.page = String(query.page);
  }
  if (query.limit != null) {
    params.limit = String(query.limit);
  }
  if (query.search?.trim()) {
    params.search = query.search.trim();
  }
  if (query.filter) {
    params.filter = query.filter;
  }

  return apiGet<SellerCommissionsResponse>(
    `/commission/seller/${encodeURIComponent(sellerId)}`,
    { params },
    'Failed to load seller earnings',
  );
}
