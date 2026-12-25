import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../../../design-system';
import type { SellerStackParamList } from '../../../../app/navigation/sellerTypes';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import type { ReviewListQuery } from '../../../reviews/reviewList';
import { ReviewListView } from '../../../reviews/ReviewListView';
import { useReviewList } from '../../../reviews/useReviewList';
import { useRequireSeller } from '../../hooks/useRequireSeller';
import { getSellerReviewsPage } from '../api/sellerReviewsApi';
import { navigateToSellerReviewDetail } from '../navigation/sellerReviewsNavigation';
import type { SellerReviewListItem } from '../types/sellerReview';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerReviews'>;

const REVIEWS_RETURN_TO = authReturnTo.sellerReviews();

export function SellerReviewsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized, sellerId } = useRequireSeller(REVIEWS_RETURN_TO);
  const load = useCallback((query: ReviewListQuery) => getSellerReviewsPage(sellerId ?? '', query), [sellerId]);
  const list = useReviewList<SellerReviewListItem>({ enabled: isAuthorized && Boolean(sellerId), load });

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  return (
    <ReviewListView
      list={list}
      role="seller"
      onOpen={(review) => {
        if (review._id) {
          navigateToSellerReviewDetail(navigation, review._id, review);
        }
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
