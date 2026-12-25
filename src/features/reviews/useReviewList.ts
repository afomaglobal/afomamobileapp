import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '../../services/api/errors';
import type { ReviewCounts, ReviewFilter, ReviewKind, ReviewListPage, ReviewListQuery } from './reviewList';

const SEARCH_DEBOUNCE_MS = 300;
const PAGE_SIZE = 10;

/** One page of reviews with search, filters and counts. Keep `load` stable (useCallback or a module function). */
export function useReviewList<T extends { _id?: string }>({
  enabled,
  load,
}: {
  enabled: boolean;
  load: (query: ReviewListQuery) => Promise<ReviewListPage<T>>;
}) {
  const [reviews, setReviews] = useState<T[]>([]);
  const [counts, setCounts] = useState<ReviewCounts | undefined>();
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [kind, setKind] = useState<ReviewKind>('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(enabled);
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
      if (!enabled) {
        setIsLoading(false);
        return;
      }
      const request = ++requestRef.current;
      if (loadedRef.current) setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);
      try {
        const query: ReviewListQuery = {
          page,
          limit: PAGE_SIZE,
          search: search || undefined,
          filter: filter === 'all' ? undefined : filter,
          kind: kind === 'all' ? undefined : kind,
          summary: 1,
        };
        let shownPage = page;
        let found = await load(query);
        const lastPage = Math.max(1, found.totalPages ?? 1);
        if (page > lastPage) {
          // The last review of the last page is gone, e.g. it was approved under "To Approve".
          shownPage = lastPage;
          found = await load({ ...query, page: lastPage });
        }
        if (request !== requestRef.current) return;
        setReviews(Array.isArray(found.reviews) ? found.reviews : []);
        setCounts(found.counts);
        setTotal(found.totalCount ?? 0);
        setTotalPages(Math.max(1, found.totalPages ?? 1));
        setCurrentPage(shownPage);
        loadedRef.current = true;
      } catch (loadError) {
        if (request === requestRef.current) setError(getErrorMessage(loadError, 'Failed to load reviews'));
      } finally {
        if (request === requestRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [enabled, filter, kind, load, search],
  );

  // Another filter or search starts on its first page.
  useEffect(() => {
    void loadPage(1);
  }, [loadPage]);

  const latestRef = useRef({ currentPage, loadPage });
  latestRef.current = { currentPage, loadPage };
  const refresh = useCallback(() => latestRef.current.loadPage(latestRef.current.currentPage), []);

  return {
    reviews,
    counts,
    total,
    currentPage,
    totalPages,
    filter,
    setFilter,
    kind,
    setKind,
    searchInput,
    setSearchInput,
    hasActiveFilters: Boolean(search) || filter !== 'all' || kind !== 'all',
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

export type ReviewListModel<T extends { _id?: string }> = ReturnType<typeof useReviewList<T>>;
