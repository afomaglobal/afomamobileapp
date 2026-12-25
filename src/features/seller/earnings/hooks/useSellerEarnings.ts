import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '../../../../services/api/errors';
import { getSellerDashboardPayoutSummary } from '../../../../services/api/sellerDashboardApi';
import type { SellerDashboardPayoutSummary } from '../../dashboard/types';
import { getSellerCommissionsPage } from '../api/sellerEarningsApi';
import type {
  SellerCommissionRecord,
  SellerEarningsCounts,
  SellerEarningsFilter,
} from '../types/sellerEarning';

const SEARCH_DEBOUNCE_MS = 300;
const PAGE_SIZE = 10;

/** One page of a seller's earnings with search, filter and counts, and what is to be paid and was paid. */
export function useSellerEarnings(sellerId?: string, initialFilter: SellerEarningsFilter = 'all') {
  const [rows, setRows] = useState<SellerCommissionRecord[]>([]);
  const [counts, setCounts] = useState<SellerEarningsCounts | undefined>();
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [filter, setFilter] = useState<SellerEarningsFilter>(initialFilter);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(Boolean(sellerId));
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payoutSummary, setPayoutSummary] = useState<SellerDashboardPayoutSummary | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const requestRef = useRef(0); // only the latest request may update the list
  const loadedRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadPage = useCallback(
    async (page: number) => {
      if (!sellerId) {
        setIsLoading(false);
        return;
      }
      const request = ++requestRef.current;
      if (loadedRef.current) setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);
      try {
        const query = {
          page,
          limit: PAGE_SIZE,
          search: search || undefined,
          filter: filter === 'all' ? undefined : filter,
        };
        let shownPage = page;
        let found = await getSellerCommissionsPage(sellerId, query);
        const lastPage = Math.max(1, found.totalPages ?? 1);
        if (page > lastPage) {
          // Fewer pages than before, e.g. the last one was paid under "Pending".
          shownPage = lastPage;
          found = await getSellerCommissionsPage(sellerId, { ...query, page: lastPage });
        }
        if (request !== requestRef.current) return;
        setRows(Array.isArray(found.commissions) ? found.commissions : []);
        setCounts(found.counts);
        setTotal(found.totalCount ?? 0);
        setTotalPages(Math.max(1, found.totalPages ?? 1));
        setCurrentPage(shownPage);
        loadedRef.current = true;
      } catch (loadError) {
        if (request === requestRef.current) setError(getErrorMessage(loadError, 'Failed to load seller earnings'));
      } finally {
        if (request === requestRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [filter, search, sellerId],
  );

  // Another filter or search starts on its first page.
  useEffect(() => {
    void loadPage(1);
  }, [loadPage]);

  const loadSummary = useCallback(async () => {
    if (!sellerId) return;
    try {
      setPayoutSummary(await getSellerDashboardPayoutSummary(sellerId));
      setSummaryError(null);
    } catch (loadError) {
      setSummaryError(getErrorMessage(loadError, 'Failed to load payout summary'));
    }
  }, [sellerId]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const latestRef = useRef({ currentPage, loadPage });
  latestRef.current = { currentPage, loadPage };
  const refresh = useCallback(async () => {
    void loadSummary();
    await latestRef.current.loadPage(latestRef.current.currentPage);
  }, [loadSummary]);

  return {
    rows,
    counts,
    total,
    currentPage,
    totalPages,
    filter,
    setFilter,
    searchInput,
    setSearchInput,
    hasActiveFilters: Boolean(search) || filter !== 'all',
    isLoading,
    isRefreshing,
    error,
    payoutSummary,
    summaryError,
    loadSummary,
    refresh,
    goToPreviousPage: () => void loadPage(currentPage - 1),
    goToNextPage: () => void loadPage(currentPage + 1),
    canGoPrevious: currentPage > 1 && !isRefreshing,
    canGoNext: currentPage < totalPages && !isRefreshing,
  };
}
