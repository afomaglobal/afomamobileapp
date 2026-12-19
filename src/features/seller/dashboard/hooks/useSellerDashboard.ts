import { useCallback, useEffect, useState } from 'react';

import {
  getSellerDashboardLatestOrders,
  getSellerDashboardOrderCounts,
  getSellerDashboardPayoutSummary,
} from '../../../../services/api/sellerDashboardApi';
import { getMyFollowerCount } from '../../../../services/api/followsApi';
import { getErrorMessage } from '../../../../services/api/errors';
import type {
  SellerDashboardOrder,
  SellerDashboardOrderCounts,
  SellerDashboardPayoutSummary,
} from '../types';
import { filterDashboardLatestOrders } from '../../utils/sellerDashboardDisplay';

export interface SellerDashboardErrors {
  counts?: string;
  payouts?: string;
  orders?: string;
}

export function useSellerDashboard(sellerId?: string) {
  const [orderCounts, setOrderCounts] = useState<SellerDashboardOrderCounts | null>(null);
  const [payoutSummary, setPayoutSummary] = useState<SellerDashboardPayoutSummary | null>(null);
  const [followerCount, setFollowerCount] = useState<number | null>(null);
  const [latestOrders, setLatestOrders] = useState<SellerDashboardOrder[]>([]);
  const [errors, setErrors] = useState<SellerDashboardErrors>({});
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadDashboard = useCallback(
    async (refreshing = false) => {
      if (!sellerId) {
        setOrderCounts(null);
        setPayoutSummary(null);
        setLatestOrders([]);
        setFollowerCount(null);
        setErrors({});
        return;
      }

      if (refreshing) {
        setIsRefreshing(true);
      }

      const nextErrors: SellerDashboardErrors = {};

      const [countsResult, payoutsResult, ordersResult, followersResult] = await Promise.allSettled([
        getSellerDashboardOrderCounts(sellerId),
        getSellerDashboardPayoutSummary(sellerId),
        getSellerDashboardLatestOrders(sellerId),
        getMyFollowerCount(),
      ]);

      if (countsResult.status === 'fulfilled') {
        setOrderCounts(countsResult.value);
      } else {
        setOrderCounts(null);
        nextErrors.counts = getErrorMessage(countsResult.reason, 'Failed to load order counts');
      }

      if (payoutsResult.status === 'fulfilled') {
        setPayoutSummary(payoutsResult.value);
      } else {
        setPayoutSummary(null);
        nextErrors.payouts = getErrorMessage(payoutsResult.reason, 'Failed to load payout summary');
      }

      if (ordersResult.status === 'fulfilled') {
        setLatestOrders(filterDashboardLatestOrders(ordersResult.value));
      } else {
        setLatestOrders([]);
        nextErrors.orders = getErrorMessage(ordersResult.reason, 'Failed to load recent orders');
      }

      setFollowerCount(followersResult.status === 'fulfilled' ? followersResult.value : null);

      setErrors(nextErrors);
      setIsRefreshing(false);
    },
    [sellerId],
  );

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return {
    orderCounts,
    payoutSummary,
    latestOrders,
    followerCount,
    errors,
    isRefreshing,
    reload: () => loadDashboard(true),
    refresh: () => loadDashboard(true),
  };
}
