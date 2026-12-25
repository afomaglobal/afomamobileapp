import { useCallback, useRef } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '../../components/ecommerce/EmptyState';
import { ErrorState } from '../../components/ecommerce/ErrorState';
import { ListCard, ListText } from '../../components/list/ListCard';
import { filterGroup, ListTop } from '../../components/list/ListTop';
import { AppText } from '../../components/ui/AppText';
import { colors, spacing } from '../../design-system';
import { OrderListPagination } from '../orders/components/OrderListPagination';
import { ReviewCardSkeleton } from './ReviewCardSkeleton';
import {
  REVIEW_KINDS,
  reviewBy,
  reviewFilters,
  reviewImage,
  reviewProduct,
  reviewStatus,
  reviewWords,
  type ListedReview,
  type ReviewRole,
} from './reviewList';
import type { ReviewListModel } from './useReviewList';

const SKELETON_ITEMS = ['r1', 'r2', 'r3'] as const;
const STARS = [1, 2, 3, 4, 5] as const;

/** The review list of admins (every shop's reviews and the sellers' replies) and of sellers (their shop's). */
export function ReviewListView<T extends ListedReview>({
  list,
  role,
  actionError,
  onDismissError,
  busyReviewId,
  onOpen,
  onMenu,
}: {
  list: ReviewListModel<T>;
  role: ReviewRole;
  actionError?: string | null;
  onDismissError?: () => void;
  busyReviewId?: string | null;
  onOpen: (review: T) => void;
  /** Leave out when opening is all there is to do. */
  onMenu?: (review: T) => void;
}) {
  const insets = useSafeAreaInsets();
  const { reviews, total, error, refresh, hasActiveFilters } = list;
  const skeleton = list.isLoading && reviews.length === 0 && !error;

  // Coming back from a review; opening the screen already loads it.
  const openedRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (openedRef.current) void refresh();
      openedRef.current = true;
    }, [refresh]),
  );

  const status = filterGroup('Status', reviewFilters(role, list.counts), list.filter, list.setFilter);
  const one = list.kind === 'replies' ? 'reply' : 'review';
  const many = role === 'admin' && list.kind === 'all' ? 'reviews and replies' : one === 'reply' ? 'replies' : 'reviews';
  const header = (
    <View style={styles.header}>
      <ListTop
        search={list.searchInput}
        onSearch={list.setSearchInput}
        placeholder="Search product, name or words"
        searchLabel="Search reviews"
        groups={role === 'admin' ? [status, filterGroup('Written by', REVIEW_KINDS, list.kind, list.setKind)] : [status]}
        count={total > 0 ? `${total} ${total === 1 && many !== 'reviews and replies' ? one : many}` : undefined}
      />
      {actionError ? <ErrorState message={actionError} onAction={onDismissError} actionLabel="Dismiss" /> : null}
      {error ? <ErrorState message={error} onAction={() => void refresh()} /> : null}
      {skeleton ? SKELETON_ITEMS.map((key) => <ReviewCardSkeleton key={key} />) : null}
    </View>
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + spacing.xxl },
        reviews.length === 0 && !skeleton && styles.empty,
      ]}
      data={reviews}
      keyExtractor={(item, index) => item._id ?? `review-${index}`}
      renderItem={({ item }) => (
        <ListCard
          title={reviewProduct(item)}
          image={reviewImage(item)}
          status={reviewStatus(role, item)}
          busy={Boolean(item._id) && busyReviewId === item._id}
          onPress={() => onOpen(item)}
          onMenuPress={onMenu ? () => onMenu(item) : undefined}
        >
          {item.isReply ? null : <Rating value={item.avgRating} />}
          <AppText variant="bodySmall" color="textPrimary" numberOfLines={2}>
            {reviewWords(item)}
          </AppText>
          <ListText lines={2}>{reviewBy(item)}</ListText>
        </ListCard>
      )}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListHeaderComponent={header}
      ListFooterComponent={
        list.totalPages > 1 ? (
          <OrderListPagination
            currentPage={list.currentPage}
            totalPages={list.totalPages}
            onPrevious={list.goToPreviousPage}
            onNext={list.goToNextPage}
            canGoPrevious={list.canGoPrevious}
            canGoNext={list.canGoNext}
          />
        ) : null
      }
      ListEmptyComponent={
        skeleton || error ? null : (
          <EmptyState
            title={hasActiveFilters ? 'No reviews here' : 'No reviews yet'}
            message={hasActiveFilters ? 'Try another search or filter.' : 'Reviews from customers will show here.'}
          />
        )
      }
      refreshControl={
        <RefreshControl refreshing={list.isRefreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />
      }
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    />
  );
}

/** Five stars and the number; read out as "4.5 out of 5". */
function Rating({ value }: { value?: number }) {
  const rating = Math.max(0, Math.min(5, Number(value) || 0));
  return (
    <View accessible accessibilityLabel={`${rating.toFixed(1)} out of 5`} style={styles.rating}>
      {STARS.map((star) => (
        <Ionicons
          key={star}
          name={rating >= star - 0.25 ? 'star' : rating >= star - 0.75 ? 'star-half' : 'star-outline'}
          size={14}
          color={colors.star}
        />
      ))}
      <AppText variant="bodySmall" style={styles.score}>
        {rating.toFixed(1)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  empty: { flexGrow: 1 },
  header: { gap: spacing.md, paddingBottom: spacing.md },
  separator: { height: spacing.md },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  score: { marginLeft: spacing.xs, fontWeight: '600' },
});
