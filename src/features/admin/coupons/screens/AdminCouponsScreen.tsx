import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useHeaderAdd } from '../../../../components/list/ListTop';
import { colors } from '../../../../design-system';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { CouponListView } from '../../../coupons/CouponListView';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { AdminProductCardActionsMenu } from '../../product-management/components/AdminProductCardActionsMenu';
import { useAdminCouponCardActions, useAdminCouponList } from '../hooks/useAdminCoupons';
import { navigateToAdminCouponForm } from '../navigation/adminCouponsNavigation';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminCoupons'>;

const RETURN_TO = authReturnTo.adminCoupons();

export function AdminCouponsScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAdmin(RETURN_TO);
  const { list, notifyCoupon, busyCouponId } = useAdminCouponList(isAuthorized);
  const { menuCoupon, menuActions, menuTitle, openMenu, closeMenu, handleView, handleMenuAction } =
    useAdminCouponCardActions(navigation, {
      onDeleteCoupon: list.deleteCoupon,
      onNotifyCoupon: notifyCoupon,
    });
  const [notice, setNotice] = useState<string | null>(route.params?.notice ?? null);

  useEffect(() => {
    if (route.params?.notice) {
      setNotice(route.params.notice);
      navigation.setParams({ notice: undefined });
    }
  }, [navigation, route.params?.notice]);

  useHeaderAdd(navigation, 'Add coupon', isAuthorized ? () => navigateToAdminCouponForm(navigation) : null);

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  return (
    <>
      <CouponListView
        list={list}
        owners
        notice={notice}
        emptyMessage="Create a coupon to offer discounts on the marketplace."
        busyCouponId={busyCouponId}
        onOpen={handleView}
        onMenu={openMenu}
      />
      <AdminProductCardActionsMenu
        visible={Boolean(menuCoupon)}
        productName={menuTitle}
        actions={menuActions}
        onClose={closeMenu}
        onSelect={handleMenuAction}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
