import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '../../../../services/api/errors';
import { getAdminSellerList } from '../../seller-management/api/adminSellerManagementApi';
import type {
  AdminSellerCounts,
  AdminSellerListItem,
  AdminSellerShippingFilter,
} from '../../seller-management/types/adminSellerManagement';

/** Backend caps GET /sellers at 100 per page. */
const PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 300;

const sellersOnly = (list: AdminSellerListItem[] | undefined) =>
  (list ?? []).filter((seller) => !seller.userRole || seller.userRole === 'seller');

/**
 * Seller Shipping list. Search and paging run on the backend (same as Seller Management),
 * so it matches name, email, shop, phone or seller ID across every seller, not just the
 * ones already loaded.
 */
export function useAdminSellerShippingList(enabled: boolean) {
  const [sellers, setSellers] = useState<AdminSellerListItem[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<AdminSellerShippingFilter>('all');
  const [counts, setCounts] = useState<AdminSellerCounts | undefined>();
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalSellers, setTotalSellers] = useState(0);
  const [isLoading, setIsLoading] = useState(enabled);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestVersionRef = useRef(0);
  const hasSellersRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'more', nextPage = 1) => {
      if (!enabled) {
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      const requestVersion = ++requestVersionRef.current;
      if (mode === 'more') setIsLoadingMore(true);
      else if (mode === 'refresh') setIsRefreshing(true);
      else setIsLoading(true);

      try {
        const response = await getAdminSellerList({
          page: nextPage,
          limit: PAGE_SIZE,
          search: searchTerm || undefined,
          group: filter === 'all' ? undefined : filter,
          summary: 'shipping',
        });
        if (requestVersion !== requestVersionRef.current) {
          return;
        }

        const pageSellers = sellersOnly(response.sellers);
        setSellers((prev) => {
          const next = mode === 'more' ? [...prev, ...pageSellers] : pageSellers;
          hasSellersRef.current = next.length > 0;
          return next;
        });
        setPage(nextPage);
        setCounts(response.counts);
        setTotalPages(Math.max(1, response.totalPages ?? 1));
        setTotalSellers(response.totalSellers ?? pageSellers.length);
        setError(null);
      } catch (loadError) {
        if (requestVersion !== requestVersionRef.current) {
          return;
        }
        if (mode !== 'more' || !hasSellersRef.current) {
          setError(getErrorMessage(loadError, 'Failed to load sellers'));
        }
      } finally {
        if (requestVersion === requestVersionRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
          setIsLoadingMore(false);
        }
      }
    },
    [enabled, filter, searchTerm],
  );

  // New search or filter (or admin access granted) → start again from page 1.
  useEffect(() => {
    void load('initial', 1);
  }, [load]);

  const refresh = useCallback(async () => {
    await load('refresh', 1);
  }, [load]);

  const loadMore = useCallback(() => {
    if (isLoading || isRefreshing || isLoadingMore || page >= totalPages) {
      return;
    }
    void load('more', page + 1);
  }, [isLoading, isLoadingMore, isRefreshing, load, page, totalPages]);

  return {
    sellers,
    totalSellers,
    searchInput,
    setSearchInput,
    filter,
    setFilter,
    counts,
    isLoading,
    isRefreshing,
    isLoadingMore,
    error,
    refresh,
    loadMore,
  };
}
