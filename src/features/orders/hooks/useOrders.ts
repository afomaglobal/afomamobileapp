import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { getErrorMessage } from '../../../services/api/errors';
import { getOrdersByUserId } from '../../../services/api/ordersApi';
import { getOrdersListCache, setOrdersListCache } from '../../../services/cache/screenCache';
import type { OrderSummary } from '../../../services/types/order';
import { clearCustomerOrderSessionPatch, peekCustomerOrderSessionPatches } from '../state/customerOrderSessionPatch';
import type { OrderCounts, OrderFilter } from '../utils/orderList';

const ORDERS_PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;

/** The buyer's own orders. The server searches, filters and counts, over all pages. */
export function useOrders(userId?: string) {
  const [saved] = useState(() => (userId ? getOrdersListCache(userId) : undefined));
  const [orders, setOrders] = useState<OrderSummary[]>(saved?.orders ?? []);
  const [totalOrders, setTotalOrders] = useState(saved?.totalOrders ?? 0);
  const [totalPages, setTotalPages] = useState(saved?.totalPages ?? 1);
  const [counts, setCounts] = useState<OrderCounts | undefined>(saved?.counts);
  const [currentPage, setCurrentPage] = useState(1);
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(Boolean(userId));
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestVersionRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadPage = useCallback(
    async (page: number) => {
      if (!userId) return;
      const requestVersion = ++requestVersionRef.current;
      const isCurrent = () => requestVersion === requestVersionRef.current;
      setIsLoading(true);
      setError(null);
      try {
        const load = (wanted: number) =>
          getOrdersByUserId(userId, {
            page: wanted,
            limit: ORDERS_PAGE_SIZE,
            summary: 1,
            group: filter === 'all' ? undefined : filter,
            search: searchTerm || undefined,
          });
        let shownPage = page;
        let response = await load(page);
        const lastPage = Math.max(1, response.totalPages ?? 1);
        if (page > lastPage) {
          shownPage = lastPage;
          response = await load(lastPage);
        }
        if (!isCurrent()) return;

        const entry = {
          orders: Array.isArray(response.orders) ? response.orders : [],
          totalOrders: response.totalOrders ?? 0,
          totalPages: Math.max(1, response.totalPages ?? 1),
          counts: response.counts,
        };
        // The server's answer is newer than what was remembered from earlier changes.
        entry.orders.forEach((order) => order._id && clearCustomerOrderSessionPatch(order._id));
        setOrders(entry.orders);
        setTotalOrders(entry.totalOrders);
        setTotalPages(entry.totalPages);
        setCounts(entry.counts);
        setCurrentPage(shownPage);
        if (shownPage === 1 && filter === 'all' && !searchTerm) setOrdersListCache(userId, entry);
      } catch (problem) {
        if (isCurrent()) setError(getErrorMessage(problem, 'Failed to load orders'));
      } finally {
        if (isCurrent()) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [filter, searchTerm, userId],
  );

  useEffect(() => {
    void loadPage(1);
  }, [loadPage]);

  // After a change on the order's page: show it at once, then load the list with its new counts.
  const reloadRef = useRef(() => {});
  reloadRef.current = () => void loadPage(currentPage);
  useFocusEffect(
    useCallback(() => {
      const patches = peekCustomerOrderSessionPatches();
      if (!patches.size) return;
      setOrders((now) =>
        now.map((order) => {
          const patch = patches.get(order._id ?? '');
          return patch ? { ...order, ...patch, stage: undefined } : order;
        }),
      );
      reloadRef.current();
    }, []),
  );

  return {
    orders,
    totalOrders,
    totalPages,
    currentPage,
    counts,
    filter,
    setFilter,
    searchInput,
    setSearchInput,
    hasActiveFilters: Boolean(searchTerm) || filter !== 'all',
    isLoading,
    isRefreshing,
    error,
    refresh: () => {
      setIsRefreshing(true);
      void loadPage(currentPage);
    },
    goToPreviousPage: () => void loadPage(currentPage - 1),
    goToNextPage: () => void loadPage(currentPage + 1),
    canGoPrevious: currentPage > 1 && !isLoading,
    canGoNext: currentPage < totalPages && !isLoading,
  };
}
