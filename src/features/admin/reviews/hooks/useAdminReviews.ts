import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { NavigationProp } from '@react-navigation/native';

import { getErrorMessage } from '../../../../services/api/errors';
import type { AdminProductCardActionId } from '../../product-management/components/AdminProductCardActionsMenu';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { useReviewList } from '../../../reviews/useReviewList';
import { getAdminReviewById, getAdminReviewsPage, updateAdminReviewStatus } from '../api/adminReviewsApi';
import type { AdminReviewDetailRecord, AdminReviewListItem, AdminReviewStatus } from '../types/adminReviews';
import { buildAdminReviewCardActions } from '../utils/adminReviewCardActions';
import { navigateToAdminReviewProductPreview } from '../utils/adminReviewProductPreview';
import { mergeAdminReviewDetail } from '../utils/adminReviewsContent';

type AdminNavigation = NavigationProp<AdminStackParamList>;

/** The list, and approving or disapproving one of its reviews. */
export function useAdminReviewList(enabled: boolean) {
  const list = useReviewList<AdminReviewListItem>({ enabled, load: getAdminReviewsPage });
  const [busyReviewId, setBusyReviewId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const { refresh } = list;

  const decide = useCallback(
    async (review: AdminReviewListItem, status: AdminReviewStatus) => {
      if (!review._id) {
        return;
      }

      setBusyReviewId(review._id);
      setActionError(null);

      try {
        await updateAdminReviewStatus(review._id, status);
        await refresh();
      } catch (err) {
        setActionError(getErrorMessage(err, 'Failed to update review status'));
      } finally {
        setBusyReviewId(null);
      }
    },
    [refresh],
  );

  return { list, decide, busyReviewId, actionError, clearActionError: () => setActionError(null) };
}

export function useAdminReviewCardActions(
  navigation: AdminNavigation,
  onDecide: (review: AdminReviewListItem, status: AdminReviewStatus) => Promise<void>,
) {
  const [menuReview, setMenuReview] = useState<AdminReviewListItem | null>(null);

  const handleView = useCallback(
    (review: AdminReviewListItem) => {
      if (!review._id) {
        return;
      }

      navigation.navigate('AdminReviewDetail', {
        reviewId: review._id,
        initialReview: review,
        listTab: review.isReply ? 'seller-replies' : 'customer',
      });
    },
    [navigation],
  );

  const handleMenuAction = useCallback(
    (actionId: AdminProductCardActionId) => {
      const review = menuReview;
      setMenuReview(null);

      if (!review) {
        return;
      }

      switch (actionId) {
        case 'view':
          handleView(review);
          break;
        case 'approvalApproved':
          void onDecide(review, 'Approved');
          break;
        case 'approvalDisapproved':
          void onDecide(review, 'Disapproved');
          break;
        case 'preview':
          navigateToAdminReviewProductPreview(navigation, review);
          break;
        default:
          break;
      }
    },
    [handleView, menuReview, navigation, onDecide],
  );

  return {
    menuReview,
    menuActions: menuReview ? buildAdminReviewCardActions(menuReview) : [],
    openMenu: setMenuReview,
    closeMenu: () => setMenuReview(null),
    handleView,
    handleMenuAction,
  };
}

interface UseAdminReviewDetailOptions {
  reviewId?: string;
  initialReview?: AdminReviewListItem;
  enabled: boolean;
}

export function useAdminReviewDetail({
  reviewId,
  initialReview,
  enabled,
}: UseAdminReviewDetailOptions) {
  const [remoteReview, setRemoteReview] = useState<AdminReviewDetailRecord | null>(
    initialReview ?? null,
  );
  const [isRefreshing, setIsRefreshing] = useState(Boolean(reviewId && !initialReview));
  const [error, setError] = useState<string | null>(null);
  const remoteReviewRef = useRef<AdminReviewDetailRecord | null>(remoteReview);

  remoteReviewRef.current = remoteReview;

  const review = useMemo(
    () => mergeAdminReviewDetail(initialReview, remoteReview),
    [initialReview, remoteReview],
  );

  useEffect(() => {
    setRemoteReview(initialReview ?? null);
  }, [initialReview, reviewId]);

  const reload = useCallback(async () => {
    if (!enabled || !reviewId) {
      setRemoteReview(null);
      setError(null);
      setIsRefreshing(false);
      return;
    }

    const hasExistingReview = Boolean(initialReview ?? remoteReviewRef.current);
    if (!hasExistingReview) {
      setIsRefreshing(true);
    }

    setError(null);

    try {
      const response = await getAdminReviewById(reviewId);
      setRemoteReview(response);
    } catch (err) {
      if (!hasExistingReview) {
        setRemoteReview(null);
        setError(getErrorMessage(err, 'Failed to load review'));
      } else {
        setError(getErrorMessage(err, 'Unable to refresh review'));
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [enabled, initialReview, reviewId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const applyReviewUpdate = useCallback((updated: AdminReviewDetailRecord) => {
    setRemoteReview((current) => mergeAdminReviewDetail(initialReview, updated));
  }, [initialReview]);

  return {
    review,
    isLoading: isRefreshing && !review,
    isRefreshing,
    error,
    reload,
    applyReviewUpdate,
  };
}
