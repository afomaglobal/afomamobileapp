import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useHeaderAdd } from '../../../../components/list/ListTop';
import { colors } from '../../../../design-system';
import type { SellerStackParamList } from '../../../../app/navigation/sellerTypes';
import { AdminProductCardActionsMenu } from '../../../admin/product-management/components/AdminProductCardActionsMenu';
import { useAuth } from '../../../auth/hooks/useAuth';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { resolveAuthUserId } from '../../../auth/utils/resolveAuthUserId';
import { CouponListView } from '../../../coupons/CouponListView';
import { useRequireSeller } from '../../hooks/useRequireSeller';
import { ShareCouponSheet } from '../components/ShareCouponSheet';
import { useSellerCouponCardActions, useSellerCouponList } from '../hooks/useSellerCoupons';
import { navigateToSellerCouponForm } from '../navigation/sellerCouponsNavigation';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerCoupons'>;

const RETURN_TO = authReturnTo.sellerCoupons();

export function SellerCouponsScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { isAuthorized } = useRequireSeller(RETURN_TO);
  const list = useSellerCouponList(isAuthorized ? resolveAuthUserId(user) : undefined);
  const { menuCoupon, menuActions, menuTitle, openMenu, closeMenu, handleView, handleMenuAction, sharing, stopSharing } =
    useSellerCouponCardActions(navigation, list.deleteCoupon);
  const [notice, setNotice] = useState<string | null>(route.params?.notice ?? null);

  useEffect(() => {
    if (route.params?.notice) {
      setNotice(route.params.notice);
      navigation.setParams({ notice: undefined });
    }
  }, [navigation, route.params?.notice]);

  useHeaderAdd(navigation, 'Add coupon', isAuthorized ? () => navigateToSellerCouponForm(navigation) : null);

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  return (
    <>
      <CouponListView
        list={list}
        notice={notice}
        emptyMessage="Create a coupon to offer discounts to your customers."
        busyCouponId={list.deletingCouponId}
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
      {sharing ? <ShareCouponSheet coupon={sharing} onClose={stopSharing} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
