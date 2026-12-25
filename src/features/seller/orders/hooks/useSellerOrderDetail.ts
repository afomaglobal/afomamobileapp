import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError } from '../../../../services/api/errors';
import { getErrorMessage } from '../../../../services/api/errors';
import { getSellerOrderDetail } from '../api/sellerOrdersApi';
import type { SellerOrderDetail, SellerOrderSummary } from '../types/sellerOrder';
import {
  applySellerOrderSessionPatch,
  setSellerOrderSessionPatch,
} from '../state/sellerOrderSessionPatch';
import { toSellerOrderListPatch } from '../utils/sellerOrderOperations';

export function useSellerOrderDetail(
  sellerId: string | undefined,
  orderId: string | undefined,
  initialOrder?: SellerOrderSummary,
) {
  const [order, setOrder] = useState<SellerOrderDetail | null>(
    applySellerOrderSessionPatch(initialOrder ?? null) ?? null,
  );
  const [isLoading, setIsLoading] = useState(Boolean(sellerId && orderId) && !initialOrder);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);

  const requestVersionRef = useRef(0);
  const hasCachedOrderRef = useRef(Boolean(initialOrder));

  useEffect(() => {
    hasCachedOrderRef.current = Boolean(initialOrder);
    if (initialOrder) {
      setOrder(applySellerOrderSessionPatch(initialOrder) ?? initialOrder);
    } else {
      setOrder(null);
    }
    setError(null);
    setIsNotFound(false);
    setIsLoading(Boolean(sellerId && orderId) && !initialOrder);
  }, [initialOrder, orderId, sellerId]);

  const loadOrder = useCallback(
    async (mode: 'initial' | 'refresh') => {
      if (!sellerId || !orderId) {
        setOrder(null);
        setError('Order unavailable.');
        setIsNotFound(false);
        setIsLoading(false);
        return;
      }

      const requestVersion = requestVersionRef.current + 1;
      requestVersionRef.current = requestVersion;

      if (mode === 'refresh') {
        setIsRefreshing(true);
      } else if (!hasCachedOrderRef.current) {
        setIsLoading(true);
      }

      setError(null);
      setIsNotFound(false);

      try {
        const response = await getSellerOrderDetail(sellerId, orderId);

        if (requestVersion !== requestVersionRef.current) {
          return;
        }

        // The server's answer is newer than what was remembered. The list still has to hear of a change.
        if (applySellerOrderSessionPatch(response) !== response) {
          setSellerOrderSessionPatch(orderId, toSellerOrderListPatch(response));
        }
        setOrder(response);
        hasCachedOrderRef.current = true;
      } catch (err) {
        if (requestVersion !== requestVersionRef.current) {
          return;
        }

        const notFound = err instanceof ApiError && err.statusCode === 404;
        setIsNotFound(notFound);

        if (!hasCachedOrderRef.current) {
          setOrder(null);
        }

        setError(
          notFound ? 'Order not found.' : getErrorMessage(err, 'Failed to load order'),
        );
      } finally {
        if (requestVersion === requestVersionRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [orderId, sellerId],
  );

  useEffect(() => {
    void loadOrder(hasCachedOrderRef.current ? 'refresh' : 'initial');
  }, [loadOrder]);

  const refresh = useCallback(async () => {
    await loadOrder('refresh');
  }, [loadOrder]);

  /** After a change: read the order again, and have the list do the same when it is back on screen. */
  const reloadChanged = useCallback(async () => {
    if (orderId) {
      setSellerOrderSessionPatch(orderId, {});
    }
    await loadOrder('refresh');
  }, [loadOrder, orderId]);

  return {
    order,
    isLoading,
    isRefreshing,
    error,
    isNotFound,
    refresh,
    reloadChanged,
  };
}
