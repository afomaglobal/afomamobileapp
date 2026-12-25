import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { getErrorMessage } from '../../../../services/api/errors';
import { getAdminOrderList } from '../api/adminOrderManagementApi';
import type { OrderCounts, OrderFilter } from '../../../orders/utils/orderList';
import type { OrderScope } from '../../../orders/utils/orderScope';
import type { AdminOrderListItem } from '../types/adminOrderManagement';
import { clearAdminOrderSessionPatch, peekAdminOrderSessionPatches } from '../state/adminOrderSessionPatch';

const ITEMS_PER_PAGE = 10;
const SEARCH_DEBOUNCE_MS = 300;

export function useAdminOrderList(enabled: boolean, initialFilter: OrderFilter = 'all', scope?: OrderScope) {
  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalOrders, setTotalOrders] = useState(0);
  const [isLoading, setIsLoading] = useState(enabled);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [counts, setCounts] = useState<OrderCounts | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<OrderFilter>(initialFilter);

  const requestVersionRef = useRef(0);
  const hasCachedOrdersRef = useRef(false);

  // Opened again from somewhere else with another filter.
  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadPage = useCallback(
    async (page: number, mode: 'initial' | 'refresh') => {
      if (!enabled) {
        setOrders([]);
        setError(null);
        setIsLoading(false);
        return;
      }

      const requestVersion = requestVersionRef.current + 1;
      requestVersionRef.current = requestVersion;

      if (mode === 'refresh') {
        setIsRefreshing(true);
      } else if (!hasCachedOrdersRef.current) {
        setIsLoading(true);
      }

      setError(null);

      try {
        let resolvedPage = page;
        let response = await getAdminOrderList({
          page: resolvedPage,
          limit: ITEMS_PER_PAGE,
          search: searchTerm || undefined,
          group: filter === 'all' ? undefined : filter,
          scope,
        });

        const maxPage = Math.max(1, response.totalPages ?? 1);
        if (resolvedPage > maxPage) {
          resolvedPage = maxPage;
          response = await getAdminOrderList({
            page: resolvedPage,
            limit: ITEMS_PER_PAGE,
            search: searchTerm || undefined,
            group: filter === 'all' ? undefined : filter,
            scope,
          });
        }

        if (requestVersion !== requestVersionRef.current) {
          return;
        }

        const rows = Array.isArray(response.orders) ? response.orders : [];
        // The server's answer is newer than what was remembered from earlier changes.
        rows.forEach((order) => order._id && clearAdminOrderSessionPatch(order._id));
        setOrders(rows);
        setCounts(response.counts);
        setTotalPages(Math.max(1, response.totalPages ?? 1));
        setTotalOrders(response.totalOrders ?? 0);
        setCurrentPage(resolvedPage);
        hasCachedOrdersRef.current = true;
      } catch (err) {
        if (requestVersion !== requestVersionRef.current) {
          return;
        }

        if (!hasCachedOrdersRef.current) {
          setOrders([]);
        }
        setError(getErrorMessage(err, 'Failed to load orders'));
      } finally {
        if (requestVersion === requestVersionRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [enabled, filter, scope, searchTerm],
  );

  useEffect(() => {
    setCurrentPage(1);
    void loadPage(1, hasCachedOrdersRef.current ? 'refresh' : 'initial');
  }, [loadPage]);

  const refresh = useCallback(async () => {
    await loadPage(currentPage, 'refresh');
  }, [currentPage, loadPage]);

  const goToPreviousPage = useCallback(() => {
    const nextPage = Math.max(1, currentPage - 1);
    if (nextPage === currentPage) {
      return;
    }
    void loadPage(nextPage, 'initial');
  }, [currentPage, loadPage]);

  const goToNextPage = useCallback(() => {
    const nextPage = Math.min(totalPages, currentPage + 1);
    if (nextPage === currentPage) {
      return;
    }
    void loadPage(nextPage, 'initial');
  }, [currentPage, loadPage, totalPages]);

  const hasActiveFilters = filter !== 'all';

  // After a change on the order's page: show it at once, then load the list with its new counts.
  const openPageRef = useRef({ currentPage, loadPage });
  openPageRef.current = { currentPage, loadPage };
  const applySessionPatchesToList = useCallback(() => {
    const patches = peekAdminOrderSessionPatches();
    if (patches.size === 0) {
      return;
    }
    void openPageRef.current.loadPage(openPageRef.current.currentPage, 'refresh');

    setOrders((current) =>
      current.map((order) => {
        const orderId = order._id;
        if (!orderId) {
          return order;
        }

        const patch = patches.get(orderId);
        return patch ? { ...order, ...patch, stage: undefined } : order;
      }),
    );
  }, []);

  useFocusEffect(
    useCallback(() => {
      applySessionPatchesToList();
    }, [applySessionPatchesToList]),
  );

  return {
    orders,
    currentPage,
    totalPages,
    totalOrders,
    isLoading,
    isRefreshing,
    error,
    searchInput,
    setSearchInput,
    filter,
    setFilter,
    counts,
    hasActiveFilters,
    refresh,
    goToPreviousPage,
    goToNextPage,
    canGoPrevious: currentPage > 1 && !isLoading,
    canGoNext: currentPage < totalPages && !isLoading,
  };
}
