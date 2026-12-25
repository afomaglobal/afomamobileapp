import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '../../services/api/errors';
import type { CouponCounts, CouponListPage, CouponListQuery, CouponOwnerFilter, CouponStateFilter } from './couponList';

const SEARCH_DEBOUNCE_MS = 300;
const PAGE_SIZE = 10;

/** One page of coupons with search, filters and counts. Keep `load` and `remove` stable (useCallback or a module function). */
export function useCouponList<T extends { _id?: string }>({
  enabled,
  load,
  remove,
}: {
  enabled: boolean;
  load: (query: CouponListQuery) => Promise<CouponListPage<T>>;
  remove: (couponId: string) => Promise<void>;
}) {
  const [coupons, setCoupons] = useState<T[]>([]);
  const [counts, setCounts] = useState<CouponCounts | undefined>();
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [filter, setFilter] = useState<CouponStateFilter>('all');
  const [owner, setOwner] = useState<CouponOwnerFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(enabled);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [deletingCouponId, setDeletingCouponId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const requestRef = useRef(0); // only the latest request may update the list
  const loadedRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadPage = useCallback(
    async (page: number) => {
      if (!enabled) {
        setIsLoading(false);
        return;
      }
      const request = ++requestRef.current;
      if (loadedRef.current) setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);
      try {
        const query: CouponListQuery = {
          page,
          limit: PAGE_SIZE,
          search: search || undefined,
          state: filter === 'all' ? undefined : filter,
          owner: owner === 'all' ? undefined : owner,
          summary: 1,
        };
        let shownPage = page;
        let found = await load(query);
        const lastPage = Math.max(1, found.totalPages ?? 1);
        if (page > lastPage) {
          // The last coupon of the last page is gone.
          shownPage = lastPage;
          found = await load({ ...query, page: lastPage });
        }
        if (request !== requestRef.current) return;
        setCoupons(Array.isArray(found.coupons) ? found.coupons : []);
        setCounts(found.counts);
        setTotal(found.totalCount ?? 0);
        setTotalPages(Math.max(1, found.totalPages ?? 1));
        setCurrentPage(shownPage);
        loadedRef.current = true;
      } catch (loadError) {
        if (request === requestRef.current) setError(getErrorMessage(loadError, 'Failed to load coupons'));
      } finally {
        if (request === requestRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [enabled, filter, load, owner, search],
  );

  // Another filter or search starts on its first page.
  useEffect(() => {
    void loadPage(1);
  }, [loadPage]);

  const latestRef = useRef({ currentPage, loadPage });
  latestRef.current = { currentPage, loadPage };
  const refresh = useCallback(() => latestRef.current.loadPage(latestRef.current.currentPage), []);

  const deleteCoupon = useCallback(
    async (couponId: string) => {
      setDeletingCouponId(couponId);
      setActionError(null);
      try {
        await remove(couponId);
        await refresh();
      } catch (deleteError) {
        setActionError(getErrorMessage(deleteError, 'Failed to delete coupon'));
      } finally {
        setDeletingCouponId(null);
      }
    },
    [refresh, remove],
  );

  return {
    coupons,
    counts,
    total,
    currentPage,
    totalPages,
    filter,
    setFilter,
    owner,
    setOwner,
    searchInput,
    setSearchInput,
    hasActiveFilters: Boolean(search) || filter !== 'all' || owner !== 'all',
    isLoading,
    isRefreshing,
    error,
    actionError,
    setActionError,
    deletingCouponId,
    deleteCoupon,
    refresh,
    goToPreviousPage: () => void loadPage(currentPage - 1),
    goToNextPage: () => void loadPage(currentPage + 1),
    canGoPrevious: currentPage > 1 && !isRefreshing,
    canGoNext: currentPage < totalPages && !isRefreshing,
  };
}

export type CouponListModel<T extends { _id?: string }> = ReturnType<typeof useCouponList<T>>;
