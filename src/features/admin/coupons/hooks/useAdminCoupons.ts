import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Alert } from 'react-native';

import { getErrorMessage } from '../../../../services/api/errors';
import { useCouponList } from '../../../coupons/useCouponList';
import type { AdminProductCardActionId } from '../../product-management/components/AdminProductCardActionsMenu';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import {
  deleteAdminCoupon,
  getAdminCouponById,
  getAdminCouponList,
  notifyAdminCouponUsers,
} from '../api/adminCouponsApi';
import type { AdminCouponDetailRecord, AdminCouponListItem } from '../types/adminCoupons';
import { buildAdminCouponCardActions } from '../utils/adminCouponCardActions';
import { getAdminCouponMenuTitle } from '../utils/adminCouponListDisplay';
import { mergeAdminCouponDetail } from '../utils/adminCouponsContent';
import {
  navigateToAdminCouponDetail,
  navigateToAdminCouponForm,
} from '../navigation/adminCouponsNavigation';

type AdminNavigation = NativeStackNavigationProp<AdminStackParamList>;

/** Everyone's coupons. */
export function useAdminCouponList(enabled: boolean) {
  const list = useCouponList<AdminCouponListItem>({ enabled, load: getAdminCouponList, remove: deleteAdminCoupon });
  const { setActionError } = list;
  const [notifyingCouponId, setNotifyingCouponId] = useState<string | null>(null);

  const notifyCoupon = useCallback(
    async (couponId: string) => {
      setNotifyingCouponId(couponId);
      setActionError(null);
      try {
        await notifyAdminCouponUsers(couponId);
      } catch (err) {
        setActionError(getErrorMessage(err, 'Failed to send coupon notification'));
      } finally {
        setNotifyingCouponId(null);
      }
    },
    [setActionError],
  );

  return { list, notifyCoupon, busyCouponId: list.deletingCouponId ?? notifyingCouponId };
}

interface UseAdminCouponCardActionsOptions {
  onDeleteCoupon: (couponId: string) => Promise<void>;
  onNotifyCoupon: (couponId: string) => Promise<void>;
}

export function useAdminCouponCardActions(
  navigation: AdminNavigation,
  { onDeleteCoupon, onNotifyCoupon }: UseAdminCouponCardActionsOptions,
) {
  const [menuCoupon, setMenuCoupon] = useState<AdminCouponListItem | null>(null);

  const menuActions = useMemo(
    () => (menuCoupon ? buildAdminCouponCardActions(menuCoupon) : []),
    [menuCoupon],
  );

  const openMenu = useCallback((coupon: AdminCouponListItem) => {
    setMenuCoupon(coupon);
  }, []);

  const closeMenu = useCallback(() => {
    setMenuCoupon(null);
  }, []);

  const handleView = useCallback(
    (coupon: AdminCouponListItem) => {
      if (!coupon._id) {
        return;
      }

      navigateToAdminCouponDetail(navigation, coupon._id, coupon);
    },
    [navigation],
  );

  const handleEdit = useCallback(
    (coupon: AdminCouponListItem) => {
      if (!coupon._id) {
        return;
      }

      navigateToAdminCouponForm(navigation, {
        couponId: coupon._id,
        initialCoupon: coupon,
      });
    },
    [navigation],
  );

  const handleDelete = useCallback(
    (coupon: AdminCouponListItem) => {
      const couponId = coupon._id;
      if (!couponId) {
        return;
      }

      Alert.alert(
        'Delete coupon?',
        `This will permanently remove ${getAdminCouponMenuTitle(coupon)}.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => {
              void onDeleteCoupon(couponId);
            },
          },
        ],
      );
    },
    [onDeleteCoupon],
  );

  const handleNotify = useCallback(
    (coupon: AdminCouponListItem) => {
      const couponId = coupon._id;
      if (!couponId) {
        return;
      }

      Alert.alert(
        'Notify users',
        `Send a marketplace notification for ${getAdminCouponMenuTitle(coupon)}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Notify',
            onPress: () => {
              void onNotifyCoupon(couponId);
            },
          },
        ],
      );
    },
    [onNotifyCoupon],
  );

  const handleMenuAction = useCallback(
    (actionId: AdminProductCardActionId) => {
      const coupon = menuCoupon;
      closeMenu();

      if (!coupon) {
        return;
      }

      switch (actionId) {
        case 'view':
          handleView(coupon);
          break;
        case 'edit':
          handleEdit(coupon);
          break;
        case 'preview':
          handleNotify(coupon);
          break;
        case 'delete':
          handleDelete(coupon);
          break;
        default:
          break;
      }
    },
    [closeMenu, handleDelete, handleEdit, handleNotify, handleView, menuCoupon],
  );

  return {
    menuCoupon,
    menuActions,
    menuTitle: menuCoupon ? getAdminCouponMenuTitle(menuCoupon) : undefined,
    openMenu,
    closeMenu,
    handleView,
    handleMenuAction,
  };
}

interface UseAdminCouponDetailOptions {
  couponId?: string;
  initialCoupon?: AdminCouponListItem;
  enabled: boolean;
}

export function useAdminCouponDetail({
  couponId,
  initialCoupon,
  enabled,
}: UseAdminCouponDetailOptions) {
  const [remoteCoupon, setRemoteCoupon] = useState<AdminCouponDetailRecord | null>(
    initialCoupon ?? null,
  );
  const [isRefreshing, setIsRefreshing] = useState(Boolean(couponId && !initialCoupon));
  const [error, setError] = useState<string | null>(null);
  const remoteCouponRef = useRef<AdminCouponDetailRecord | null>(remoteCoupon);

  remoteCouponRef.current = remoteCoupon;

  const coupon = mergeAdminCouponDetail(initialCoupon, remoteCoupon);

  useEffect(() => {
    setRemoteCoupon(initialCoupon ?? null);
  }, [initialCoupon, couponId]);

  const reload = useCallback(async () => {
    if (!enabled || !couponId) {
      setRemoteCoupon(null);
      setError(null);
      setIsRefreshing(false);
      return;
    }

    const hasExistingCoupon = Boolean(initialCoupon ?? remoteCouponRef.current);
    if (!hasExistingCoupon) {
      setIsRefreshing(true);
    }

    setError(null);

    try {
      const response = await getAdminCouponById(couponId);
      setRemoteCoupon(response);
    } catch (err) {
      if (!hasExistingCoupon) {
        setRemoteCoupon(null);
        setError(getErrorMessage(err, 'Failed to load coupon'));
      } else {
        setError(getErrorMessage(err, 'Unable to refresh coupon'));
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [couponId, enabled, initialCoupon]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const applyCouponUpdate = useCallback((updated: AdminCouponDetailRecord) => {
    setRemoteCoupon(updated);
  }, []);

  return {
    coupon,
    isLoading: isRefreshing && !coupon,
    isRefreshing,
    error,
    reload,
    applyCouponUpdate,
  };
}
