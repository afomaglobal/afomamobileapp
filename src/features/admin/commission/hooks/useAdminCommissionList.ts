import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '../../../../services/api/errors';
import {
  getAdminCommissionPage,
  getAdminCommissionTotalAmount,
  postAdminCommissionPay,
  putAdminCommissionPayoutStatus,
} from '../api/adminCommissionApi';
import type {
  AdminCommissionCounts,
  AdminCommissionDisplayRow,
  AdminCommissionFilter,
  AdminCommissionManagementParams,
  AdminCommissionPayeeFilter,
  AdminCommissionStatusMutation,
} from '../types/adminCommission';
import { mapAdminCommissionRecordsToDisplayRows } from '../utils/adminCommissionDisplayMapper';

const SEARCH_DEBOUNCE_MS = 300;
const PAGE_SIZE = 10;

/** One page of payouts with search, filters and counts; AFOMA's total; paying one and changing its status. */
export function useAdminCommissionList(enabled: boolean, params?: AdminCommissionManagementParams) {
  const [rows, setRows] = useState<AdminCommissionDisplayRow[]>([]);
  const [counts, setCounts] = useState<AdminCommissionCounts | undefined>();
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [filter, setFilter] = useState<AdminCommissionFilter>(params?.initialFilter ?? 'all');
  const [payee, setPayee] = useState<AdminCommissionPayeeFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(enabled);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [earned, setEarned] = useState<number | null>(null);
  const [earnedError, setEarnedError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const requestRef = useRef(0); // only the latest request may update the list
  const loadedRef = useRef(false);
  const busyRef = useRef(false); // a second tap must not pay twice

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
        const query = {
          page,
          limit: PAGE_SIZE,
          search: search || undefined,
          filter: filter === 'all' ? undefined : filter,
          role: payee === 'all' ? undefined : payee,
        };
        let shownPage = page;
        let found = await getAdminCommissionPage(query);
        const lastPage = Math.max(1, found.totalPages ?? 1);
        if (page > lastPage) {
          // The last payout of the last page is gone, e.g. it was paid under "Pending".
          shownPage = lastPage;
          found = await getAdminCommissionPage({ ...query, page: lastPage });
        }
        if (request !== requestRef.current) return;
        setRows(mapAdminCommissionRecordsToDisplayRows(Array.isArray(found.commissions) ? found.commissions : []));
        setCounts(found.counts);
        setTotal(found.totalCount ?? 0);
        setTotalPages(Math.max(1, found.totalPages ?? 1));
        setCurrentPage(shownPage);
        loadedRef.current = true;
      } catch (loadError) {
        if (request === requestRef.current) setError(getErrorMessage(loadError, 'Unable to load commissions'));
      } finally {
        if (request === requestRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [enabled, filter, payee, search],
  );

  // Another filter or search starts on its first page.
  useEffect(() => {
    void loadPage(1);
  }, [loadPage]);

  const loadEarned = useCallback(async () => {
    if (!enabled) return;
    try {
      const { totalCommission } = await getAdminCommissionTotalAmount();
      setEarned(totalCommission == null ? null : Number(totalCommission));
      setEarnedError(null);
    } catch (loadError) {
      setEarnedError(getErrorMessage(loadError, 'Failed to load total commission'));
    }
  }, [enabled]);

  useEffect(() => {
    void loadEarned();
  }, [loadEarned]);

  const latestRef = useRef({ currentPage, loadPage });
  latestRef.current = { currentPage, loadPage };
  const refresh = useCallback(async () => {
    void loadEarned();
    await latestRef.current.loadPage(latestRef.current.currentPage);
  }, [loadEarned]);

  const save = useCallback(
    async (row: AdminCommissionDisplayRow, send: () => Promise<unknown>, failed: string) => {
      if (busyRef.current) return false;
      busyRef.current = true;
      setBusyId(row.commissionId);
      setActionError(null);
      let done = true;
      try {
        await send();
      } catch (saveError) {
        done = false;
        setActionError(getErrorMessage(saveError, failed));
      }
      // Also after an error: Korapay's answer may have changed the status.
      await refresh();
      busyRef.current = false;
      setBusyId(null);
      return done;
    },
    [refresh],
  );

  const pay = useCallback(
    (row: AdminCommissionDisplayRow) =>
      save(row, () => postAdminCommissionPay(row.commissionId, false), 'The payout could not be sent. Please try again.'),
    [save],
  );
  const updateStatus = useCallback(
    (row: AdminCommissionDisplayRow, status: AdminCommissionStatusMutation) =>
      save(row, () => putAdminCommissionPayoutStatus(row.commissionId, status), 'Failed to update payout status'),
    [save],
  );

  return {
    rows,
    counts,
    total,
    currentPage,
    totalPages,
    filter,
    setFilter,
    payee,
    setPayee,
    searchInput,
    setSearchInput,
    hasActiveFilters: Boolean(search) || filter !== 'all' || payee !== 'all',
    isLoading,
    isRefreshing,
    error,
    earned,
    earnedError,
    loadEarned,
    refresh,
    goToPreviousPage: () => void loadPage(currentPage - 1),
    goToNextPage: () => void loadPage(currentPage + 1),
    canGoPrevious: currentPage > 1 && !isRefreshing,
    canGoNext: currentPage < totalPages && !isRefreshing,
    busyId,
    actionError,
    clearActionError: () => setActionError(null),
    pay,
    updateStatus,
  };
}
