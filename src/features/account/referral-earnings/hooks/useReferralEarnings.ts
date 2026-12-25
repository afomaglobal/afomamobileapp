import { useCallback, useEffect, useRef, useState } from 'react';

import { getAffiliateCommissions } from '../../../../services/api/commissionApi';
import { getErrorMessage } from '../../../../services/api/errors';
import type { AffiliateCommissionRecord, AffiliateEarningsCounts } from '../../../../services/types/commission';
import type { ReferralEarningsPayoutStatusFilter, ReferralEarningsSummary } from '../types/referralEarning';
import { referralSummaryFromTotals } from '../utils/referralEarningsSummary';

const SEARCH_DEBOUNCE_MS = 300;
const PAGE_SIZE = 10;

/** One page of an affiliate's earnings with search, filter and counts, and all that is pending and was paid. */
export function useReferralEarnings(userId?: string, initialFilter: ReferralEarningsPayoutStatusFilter = '') {
  const [rows, setRows] = useState<AffiliateCommissionRecord[]>([]);
  const [counts, setCounts] = useState<AffiliateEarningsCounts | undefined>();
  // null until loaded, so the card shows a dash instead of CAD 0.00 first.
  const [summary, setSummary] = useState<ReferralEarningsSummary | null>(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [filter, setFilter] = useState<ReferralEarningsPayoutStatusFilter>(initialFilter);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(Boolean(userId));
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0); // only the latest request may update the list
  const loadedRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadPage = useCallback(
    async (page: number) => {
      if (!userId) {
        setIsLoading(false);
        return;
      }
      const request = ++requestRef.current;
      if (loadedRef.current) setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);
      try {
        const query = { page, limit: PAGE_SIZE, search: search || undefined, payoutStatus: filter || undefined };
        let shownPage = page;
        let found = await getAffiliateCommissions(userId, query);
        const lastPage = Math.max(1, found.totalPages ?? 1);
        if (page > lastPage) {
          // Fewer pages than before, e.g. the last one was paid under "Pending".
          shownPage = lastPage;
          found = await getAffiliateCommissions(userId, { ...query, page: lastPage });
        }
        if (request !== requestRef.current) return;
        setRows(Array.isArray(found.commissions) ? found.commissions : []);
        setCounts(found.counts);
        setSummary(referralSummaryFromTotals(found));
        setTotal(found.totalCount ?? 0);
        setTotalPages(Math.max(1, found.totalPages ?? 1));
        setCurrentPage(shownPage);
        loadedRef.current = true;
      } catch (loadError) {
        if (request === requestRef.current) setError(getErrorMessage(loadError, 'Failed to load your earnings'));
      } finally {
        if (request === requestRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [filter, search, userId],
  );

  // Another filter or search starts on its first page.
  useEffect(() => {
    void loadPage(1);
  }, [loadPage]);

  const latestRef = useRef({ currentPage, loadPage });
  latestRef.current = { currentPage, loadPage };
  const refresh = useCallback(() => latestRef.current.loadPage(latestRef.current.currentPage), []);

  return {
    rows,
    counts,
    summary,
    total,
    currentPage,
    totalPages,
    filter,
    setFilter,
    searchInput,
    setSearchInput,
    hasActiveFilters: Boolean(search) || Boolean(filter),
    isLoading,
    isRefreshing,
    error,
    refresh,
    goToPreviousPage: () => void loadPage(currentPage - 1),
    goToNextPage: () => void loadPage(currentPage + 1),
    canGoPrevious: currentPage > 1 && !isRefreshing,
    canGoNext: currentPage < totalPages && !isRefreshing,
  };
}
