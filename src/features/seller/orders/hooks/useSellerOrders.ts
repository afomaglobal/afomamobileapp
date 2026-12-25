import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { getErrorMessage } from '../../../../services/api/errors';
import {
  fetchSellerBookingEvents,
  type SellerBookingEvent,
} from '../../../services/api/serviceBookingApi';
import { getSellerOrdersPage } from '../api/sellerOrdersApi';
import { orderScopeParams, type OrderScope } from '../../../orders/utils/orderScope';
import type { OrderCounts } from '../../../orders/utils/orderList';
import type {
  GetSellerOrdersParams,
  SellerOrderFilter,
  SellerOrderSummary,
} from '../types/sellerOrder';
import { clearSellerOrderSessionPatch, peekSellerOrderSessionPatches } from '../state/sellerOrderSessionPatch';
import { getSellerServiceLines } from '../utils/sellerServiceOrder';

const ITEMS_PER_PAGE = 10;
const SEARCH_DEBOUNCE_MS = 300;
const ALL_ORDERS: OrderScope = {};

export function useSellerOrders(sellerId?: string, initialFilter: SellerOrderFilter = 'all', scope: OrderScope = ALL_ORDERS) {
  const [orders, setOrders] = useState<SellerOrderSummary[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalOrders, setTotalOrders] = useState(0);
  const [isLoading, setIsLoading] = useState(Boolean(sellerId));
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [counts, setCounts] = useState<OrderCounts | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<SellerOrderFilter>(initialFilter);

  const [events, setEvents] = useState<SellerBookingEvent[]>([]);
  const [eventKey, setEventKey] = useState(''); // '' = all events

  const requestVersionRef = useRef(0);
  const hasCachedOrdersRef = useRef(false);

  // Opened again from somewhere else with another filter.
  useEffect(() => {
    setFilter(initialFilter);
    setEventKey('');
  }, [initialFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadPage = useCallback(
    async (page: number, mode: 'initial' | 'refresh') => {
      if (!sellerId) {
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
        const params: GetSellerOrdersParams = {
          limit: ITEMS_PER_PAGE,
          summary: 1,
          search: searchTerm || undefined,
          ...orderScopeParams(scope),
          ...(filter === 'appointments'
            ? { appointments: 1, event: eventKey || undefined }
            : { group: filter === 'all' ? undefined : filter }),
        };

        let resolvedPage = page;
        let response = await getSellerOrdersPage(sellerId, { ...params, page: resolvedPage });

        const maxPage = Math.max(1, response.totalPages ?? 1);
        if (resolvedPage > maxPage) {
          resolvedPage = maxPage;
          response = await getSellerOrdersPage(sellerId, { ...params, page: resolvedPage });
        }

        if (requestVersion !== requestVersionRef.current) {
          return;
        }

        let nextOrders = Array.isArray(response.orders) ? response.orders : [];
        if (filter === 'appointments') {
          nextOrders = nextOrders.filter((order) => getSellerServiceLines(order).length > 0);
        }

        // The server's answer is newer than what was remembered from earlier changes.
        nextOrders.forEach((order) => order._id && clearSellerOrderSessionPatch(order._id));
        setOrders(nextOrders);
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
    [eventKey, filter, scope, searchTerm, sellerId],
  );

  const loadEvents = useCallback(async () => {
    if (!sellerId || filter !== 'appointments') {
      return;
    }
    try {
      setEvents(await fetchSellerBookingEvents(sellerId));
    } catch {
      setEvents([]); // the list still works without the filter
    }
  }, [filter, sellerId]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    setCurrentPage(1);
    void loadPage(1, hasCachedOrdersRef.current ? 'refresh' : 'initial');
  }, [loadPage]);

  const refresh = useCallback(async () => {
    void loadEvents();
    await loadPage(currentPage, 'refresh');
  }, [currentPage, loadEvents, loadPage]);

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

  const applyFilter = useCallback((next: SellerOrderFilter) => {
    setFilter(next);
    setEventKey('');
  }, []);

  const hasActiveFilters = Boolean(searchTerm) || filter !== 'all';

  // After a change on the order's page: show it at once, then load the list with its new counts.
  const openPageRef = useRef({ currentPage, loadPage });
  openPageRef.current = { currentPage, loadPage };
  const applySessionPatchesToList = useCallback(() => {
    const patches = peekSellerOrderSessionPatches();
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
    events,
    eventKey,
    setEventKey,
    counts,
    hasActiveFilters,
    applyFilter,
    refresh,
    goToPreviousPage,
    goToNextPage,
    canGoPrevious: currentPage > 1 && !isLoading,
    canGoNext: currentPage < totalPages && !isLoading,
  };
}
