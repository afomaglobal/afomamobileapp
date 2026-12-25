import { useCallback, useEffect, useRef, useState } from 'react';

import { getSellerProductsManagementPage } from '../../../../services/api/productsApi';
import type { PaginationParams } from '../../../../services/types/common';
import { getErrorMessage } from '../../../../services/api/errors';
import { isDownloadableProductManagementBlocked } from '../../../products/utils/downloadableProductManagementPolicy';
import type { ListingCounts, Product } from '../../../../services/types/product';
import type { ListingFilter, SellerListingKindFilter } from '../utils/sellerListings';

const ITEMS_PER_PAGE = 10;
const SEARCH_DEBOUNCE_MS = 300;

function listingKindToApiView(
  listingKind: SellerListingKindFilter,
): PaginationParams['view'] | undefined {
  if (listingKind === 'services') {
    return 'services';
  }
  if (listingKind === 'products') {
    return 'products';
  }
  return undefined;
}

export function useSellerProducts(
  sellerId?: string,
  initialListingKind: SellerListingKindFilter = 'all',
  initialFilter: ListingFilter = 'all',
) {
  const [products, setProducts] = useState<Product[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const [isLoading, setIsLoading] = useState(Boolean(sellerId));
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<ListingFilter>(initialFilter);
  const [counts, setCounts] = useState<ListingCounts | undefined>();
  const [listingKind, setListingKind] = useState<SellerListingKindFilter>(initialListingKind);

  const requestVersionRef = useRef(0);
  const hasCachedProductsRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadPage = useCallback(
    async (page: number, mode: 'initial' | 'refresh') => {
      if (!sellerId) {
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
        const listParams: PaginationParams = {
          page: resolvedPage,
          limit: ITEMS_PER_PAGE,
          view: listingKindToApiView(listingKind),
          excludeDownloadable: 1,
          group: filter === 'all' ? undefined : filter,
          search: searchTerm || undefined,
          summary: 1,
        };
        let response = await getSellerProductsManagementPage(sellerId, listParams);

        const maxPage = Math.max(1, response.pagination?.totalPages ?? 1);
        if (resolvedPage > maxPage) {
          resolvedPage = maxPage;
          response = await getSellerProductsManagementPage(sellerId, {
            ...listParams,
            page: resolvedPage,
          });
        }

        if (requestVersion !== requestVersionRef.current) {
          return;
        }

        // Digital products aren't offered in the app; also filtered here in case the server
        // hasn't been updated with excludeDownloadable yet.
        setProducts(
          Array.isArray(response.products)
            ? response.products.filter((product) => !isDownloadableProductManagementBlocked(product.productType))
            : [],
        );
        setCounts(response.counts);
        setTotalPages(Math.max(1, response.pagination?.totalPages ?? 1));
        setTotalProducts(response.pagination?.totalProducts ?? 0);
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
    [filter, listingKind, searchTerm, sellerId],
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

  return {
    products,
    counts,
    totalProducts,
    currentPage,
    totalPages,
    isLoading,
    isRefreshing,
    error,
    searchInput,
    setSearchInput,
    filter,
    setFilter,
    hasActiveFilters: Boolean(searchTerm) || filter !== 'all',
    listingKind,
    setListingKind,
    refresh,
    goToPreviousPage,
    goToNextPage,
    canGoPrevious: currentPage > 1 && !isLoading,
    canGoNext: currentPage < totalPages && !isLoading,
  };
}
