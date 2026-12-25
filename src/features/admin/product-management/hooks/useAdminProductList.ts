import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { getErrorMessage } from '../../../../services/api/errors';
import {
  getAdminProductList,
  updateAdminProductsStoreVisibility,
} from '../api/adminProductManagementApi';
import type { ListingCounts } from '../../../../services/types/product';
import type { ListingFilter } from '../../../seller/products/utils/sellerListings';
import type {
  AdminProductListItem,
  AdminProductListQuery,
  AdminProductManagementParams,
} from '../types/adminProductManagement';
import { consumeAdminProductListRefreshRequest } from '../state/adminProductListRefresh';
import {
  applyAdminProductSessionPatch,
  clearAdminProductSessionPatch,
  peekAdminProductSessionPatches,
  setAdminProductSessionPatch,
} from '../state/adminProductSessionPatch';

const ITEMS_PER_PAGE = 10;
const SEARCH_DEBOUNCE_MS = 300;

function listingKindToApiView(
  listingKind: AdminProductManagementParams['listingKind'] | 'all',
): AdminProductListQuery['view'] | undefined {
  if (listingKind === 'services') {
    return 'services';
  }
  if (listingKind === 'products') {
    return 'products';
  }
  return undefined;
}

export function useAdminProductList(
  enabled: boolean,
  initialFilters?: AdminProductManagementParams,
) {
  const listingKind = initialFilters?.listingKind ?? 'all';
  const listView = listingKindToApiView(listingKind);
  const [products, setProducts] = useState<AdminProductListItem[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const [isLoading, setIsLoading] = useState(enabled);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<ListingFilter>(initialFilters?.initialFilter ?? 'all');
  const [counts, setCounts] = useState<ListingCounts | undefined>();
  const [actionError, setActionError] = useState<string | null>(null);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  const requestVersionRef = useRef(0);
  const hasCachedProductsRef = useRef(false);

  // Opened again from somewhere else with another filter.
  useEffect(() => {
    setFilter(initialFilters?.initialFilter ?? 'all');
  }, [initialFilters?.initialFilter, listingKind]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadPage = useCallback(
    async (page: number, mode: 'initial' | 'refresh') => {
      if (!enabled) {
        setProducts([]);
        setError(null);
        setIsLoading(false);
        return;
      }

      const requestVersion = requestVersionRef.current + 1;
      requestVersionRef.current = requestVersion;

      if (mode === 'refresh') {
        setIsRefreshing(true);
      } else if (!hasCachedProductsRef.current) {
        setIsLoading(true);
      }

      setError(null);

      try {
        let resolvedPage = page;
        const query: AdminProductListQuery = {
          page: resolvedPage,
          limit: ITEMS_PER_PAGE,
          view: listView,
          search: searchTerm || undefined,
          group: filter === 'all' ? undefined : filter,
        };
        let response = await getAdminProductList(query);

        const maxPage = Math.max(1, response.totalPages ?? 1);
        if (resolvedPage > maxPage) {
          resolvedPage = maxPage;
          response = await getAdminProductList({ ...query, page: resolvedPage });
        }

        if (requestVersion !== requestVersionRef.current) {
          return;
        }

        // The server's answer is newer than what was remembered from earlier changes.
        response.products.forEach((product) => product._id && clearAdminProductSessionPatch(product._id));
        setProducts(response.products);
        setCounts(response.counts);
        setTotalPages(Math.max(1, response.totalPages ?? 1));
        setTotalProducts(response.totalProducts ?? 0);
        setCurrentPage(resolvedPage);
        hasCachedProductsRef.current = true;
      } catch (err) {
        if (requestVersion !== requestVersionRef.current) {
          return;
        }

        if (!hasCachedProductsRef.current) {
          setProducts([]);
        }
        setError(getErrorMessage(err, 'Failed to load products'));
      } finally {
        if (requestVersion === requestVersionRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [enabled, filter, listView, searchTerm],
  );

  useEffect(() => {
    setCurrentPage(1);
    hasCachedProductsRef.current = false;
    void loadPage(1, 'initial');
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

  const updateProductsInList = useCallback(
    (productIds: string[], patch: Partial<AdminProductListItem>) => {
      const idSet = new Set(productIds);
      setProducts((current) =>
        current.map((product) =>
          product._id && idSet.has(product._id) ? { ...product, ...patch } : product,
        ),
      );
    },
    [],
  );

  const bulkSetStoreVisibility = useCallback(
    async (productIds: string[], status: 0 | 1) => {
      if (productIds.length === 0) {
        return false;
      }

      setActionError(null);
      setIsBulkUpdating(true);

      try {
        await updateAdminProductsStoreVisibility(productIds, status);

        for (const id of productIds) {
          setAdminProductSessionPatch(id, { status });
        }

        updateProductsInList(productIds, { status });
        void loadPage(currentPage, 'refresh');
        return true;
      } catch (err) {
        setActionError(getErrorMessage(err, 'Failed to update product visibility'));
        return false;
      } finally {
        setIsBulkUpdating(false);
      }
    },
    [currentPage, loadPage, updateProductsInList],
  );

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const applySessionPatchesToList = useCallback(() => {
    const patches = peekAdminProductSessionPatches();
    if (patches.size === 0) {
      return;
    }

    setProducts((current) =>
      current.map((product) => {
        const productId = product._id;
        if (!productId) {
          return product;
        }

        const patch = patches.get(productId);
        return patch ? applyAdminProductSessionPatch(product) ?? product : product;
      }),
    );
  }, []);

  // Only when the screen is opened: changing a filter loads its own first page.
  const openPageRef = useRef({ currentPage, loadPage });
  openPageRef.current = { currentPage, loadPage };
  useFocusEffect(
    useCallback(() => {
      applySessionPatchesToList();
      const { refresh: shouldRefresh, resetToFirstPage } = consumeAdminProductListRefreshRequest();
      if (shouldRefresh) {
        const open = openPageRef.current;
        void open.loadPage(resetToFirstPage ? 1 : open.currentPage, resetToFirstPage ? 'initial' : 'refresh');
      }
    }, [applySessionPatchesToList]),
  );

  return {
    products,
    currentPage,
    totalPages,
    totalProducts,
    isLoading,
    isRefreshing,
    error,
    searchInput,
    setSearchInput,
    filter,
    setFilter,
    counts,
    hasActiveFilters: Boolean(searchTerm) || filter !== 'all',
    refresh,
    goToPreviousPage,
    goToNextPage,
    canGoPrevious: currentPage > 1 && !isLoading,
    canGoNext: currentPage < totalPages && !isLoading,
    actionError,
    clearActionError,
    isBulkUpdating,
    bulkSetStoreVisibility,
  };
}
