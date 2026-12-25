import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError } from '../../../../services/api/errors';
import { getErrorMessage } from '../../../../services/api/errors';
import { getAdminOrderById } from '../api/adminOrderManagementApi';
import type { AdminOrderDetail, AdminOrderListItem } from '../types/adminOrderManagement';
import {
  applyAdminOrderSessionPatch,
  setAdminOrderSessionPatch,
} from '../state/adminOrderSessionPatch';
import { toAdminOrderListPatch } from '../utils/adminOrderOperations';

export function useAdminOrderDetail(
  orderId: string | undefined,
  initialOrder?: AdminOrderListItem,
) {
  const [order, setOrder] = useState<AdminOrderDetail | null>(
    applyAdminOrderSessionPatch(initialOrder ?? null) ?? null,
  );
  const [isLoading, setIsLoading] = useState(Boolean(orderId) && !initialOrder);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);

  const requestVersionRef = useRef(0);
  const hasCachedOrderRef = useRef(Boolean(initialOrder));

  useEffect(() => {
    hasCachedOrderRef.current = Boolean(initialOrder);
    if (initialOrder) {
      setOrder(applyAdminOrderSessionPatch(initialOrder) ?? initialOrder);
    } else {
      setOrder(null);
    }
    setError(null);
    setIsNotFound(false);
    setIsLoading(Boolean(orderId) && !initialOrder);
  }, [initialOrder, orderId]);

  const loadOrder = useCallback(
    async (mode: 'initial' | 'refresh') => {
      if (!orderId) {
        setOrder(null);
        setError(null);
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
        const response = await getAdminOrderById(orderId);

        if (requestVersion !== requestVersionRef.current) {
          return;
        }

        // The server's answer is newer than what was remembered. The list still has to hear of a change.
        if (applyAdminOrderSessionPatch(response) !== response) {
          setAdminOrderSessionPatch(orderId, toAdminOrderListPatch(response));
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
    [orderId],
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
      setAdminOrderSessionPatch(orderId, {});
    }
    await loadOrder('refresh');
  }, [loadOrder, orderId]);

  const applyOrderUpdate = useCallback(
    (updatedOrder: AdminOrderDetail) => {
      if (!orderId) {
        return;
      }

      // Always the server's own answer: a kept copy would show a booked parcel as not booked.
      const { unbookedShipments: _unbooked, ...patch } = updatedOrder;
      setAdminOrderSessionPatch(orderId, patch);
      setOrder(updatedOrder);
    },
    [orderId],
  );

  return {
    order,
    isLoading,
    isRefreshing,
    error,
    isNotFound,
    refresh,
    reloadChanged,
    applyOrderUpdate,
  };
}
