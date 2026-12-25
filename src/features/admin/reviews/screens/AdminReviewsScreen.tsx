import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../../../design-system';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { reviewProduct } from '../../../reviews/reviewList';
import { ReviewListView } from '../../../reviews/ReviewListView';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { AdminProductCardActionsMenu } from '../../product-management/components/AdminProductCardActionsMenu';
import { useAdminReviewCardActions, useAdminReviewList } from '../hooks/useAdminReviews';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminReviews'>;

const RETURN_TO = authReturnTo.adminReviews();

export function AdminReviewsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAdmin(RETURN_TO);
  const { list, decide, busyReviewId, actionError, clearActionError } = useAdminReviewList(isAuthorized);
  const { menuReview, menuActions, openMenu, closeMenu, handleView, handleMenuAction } =
    useAdminReviewCardActions(navigation, decide);

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  return (
    <>
      <ReviewListView
        list={list}
        role="admin"
        actionError={actionError}
        onDismissError={clearActionError}
        busyReviewId={busyReviewId}
        onOpen={handleView}
        onMenu={openMenu}
      />
      <AdminProductCardActionsMenu
        visible={Boolean(menuReview)}
        productName={menuReview ? reviewProduct(menuReview) : undefined}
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
