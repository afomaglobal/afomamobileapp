import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { NavigationProp, ParamListBase } from '@react-navigation/native';
import { Alert } from 'react-native';

import { getErrorMessage } from '../../../../services/api/errors';
import { couponState, type CouponListQuery } from '../../../coupons/couponList';
import { useCouponList } from '../../../coupons/useCouponList';
import type { AdminProductCardActionId } from '../../../admin/product-management/components/AdminProductCardActionsMenu';
import type { SellerStackParamList } from '../../../../app/navigation/sellerTypes';
import { deleteSellerCoupon, getSellerCoupon, getSellerCouponsPage } from '../api/sellerCouponsApi';
import {
  navigateToSellerCouponDetail,
  navigateToSellerCouponForm,
} from '../navigation/sellerCouponsNavigation';
import type { SellerCoupon } from '../types/sellerCoupon';
import { buildSellerCouponCardActions } from '../utils/sellerCouponCardActions';
import { getSellerCouponMenuTitle } from '../utils/sellerCouponListDisplay';
import { mapSellerCouponToFormValues } from '../utils/sellerCouponValidation';

type SellerNavigation = NavigationProp<SellerStackParamList & ParamListBase>;

export function useSellerCouponList(userId: string | undefined) {
  const load = useCallback((query: CouponListQuery) => getSellerCouponsPage(userId ?? '', query), [userId]);
  return useCouponList<SellerCoupon>({ enabled: Boolean(userId), load, remove: deleteSellerCoupon });
}

export function useSellerCouponCardActions(
  navigation: SellerNavigation,
  onDeleteCoupon: (couponId: string) => Promise<void>,
) {
  const [menuCoupon, setMenuCoupon] = useState<SellerCoupon | null>(null);

  /** The coupon they are making a link for. */
  const [sharing, setSharing] = useState<SellerCoupon | null>(null);

  const menuActions = useMemo(
    () => buildSellerCouponCardActions(Boolean(menuCoupon) && couponState(menuCoupon!) === 'active'),
    [menuCoupon],
  );

  const openMenu = useCallback((coupon: SellerCoupon) => {
    setMenuCoupon(coupon);
  }, []);

  const closeMenu = useCallback(() => {
    setMenuCoupon(null);
  }, []);

  const handleView = useCallback(
    (coupon: SellerCoupon) => {
      if (!coupon._id) {
        return;
      }

      navigateToSellerCouponDetail(navigation, coupon._id, coupon);
    },
    [navigation],
  );

  const handleEdit = useCallback(
    (coupon: SellerCoupon) => {
      if (!coupon._id) {
        return;
      }

      navigateToSellerCouponForm(navigation, {
        couponId: coupon._id,
        initialCoupon: coupon,
      });
    },
    [navigation],
  );

  const handleDelete = useCallback(
    (coupon: SellerCoupon) => {
      const couponId = coupon._id;
      if (!couponId) {
        return;
      }

      Alert.alert(
        'Delete coupon?',
        `This will permanently remove ${getSellerCouponMenuTitle(coupon)}.`,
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

  const handleMenuAction = useCallback(
    (actionId: AdminProductCardActionId) => {
      const coupon = menuCoupon;
      closeMenu();

      if (!coupon) {
        return;
      }

      switch (actionId) {
        case 'share':
          // iOS opens the sheet only after the menu is gone.
          setTimeout(() => setSharing(coupon), 350);
          break;
        case 'view':
          handleView(coupon);
          break;
        case 'edit':
          handleEdit(coupon);
          break;
        case 'delete':
          handleDelete(coupon);
          break;
        default:
          break;
      }
    },
    [closeMenu, handleDelete, handleEdit, handleView, menuCoupon],
  );

  return {
    menuCoupon,
    menuActions,
    menuTitle: menuCoupon ? getSellerCouponMenuTitle(menuCoupon) : undefined,
    openMenu,
    closeMenu,
    handleView,
    handleMenuAction,
    sharing,
    stopSharing: () => setSharing(null),
  };
}

interface UseSellerCouponDetailOptions {
  couponId?: string;
  initialCoupon?: SellerCoupon;
  enabled: boolean;
}

export function useSellerCouponDetail({
  couponId,
  initialCoupon,
  enabled,
}: UseSellerCouponDetailOptions) {
  const [remoteCoupon, setRemoteCoupon] = useState<SellerCoupon | null>(initialCoupon ?? null);
  const [isRefreshing, setIsRefreshing] = useState(Boolean(couponId && !initialCoupon));
  const [error, setError] = useState<string | null>(null);
  const remoteCouponRef = useRef<SellerCoupon | null>(remoteCoupon);

  remoteCouponRef.current = remoteCoupon;

  const coupon = remoteCoupon ?? initialCoupon ?? null;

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
      const response = await getSellerCoupon(couponId);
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

  return {
    coupon,
    isLoading: isRefreshing && !coupon,
    isRefreshing,
    error,
    reload,
  };
}
