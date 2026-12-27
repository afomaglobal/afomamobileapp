import { useCallback, useRef } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '../../components/ecommerce/EmptyState';
import { ErrorState } from '../../components/ecommerce/ErrorState';
import { ListAmount, ListCard, ListText } from '../../components/list/ListCard';
import { filterGroup, ListTop } from '../../components/list/ListTop';
import { AppCard } from '../../components/ui/AppCard';
import { AppText } from '../../components/ui/AppText';
import { colors, spacing } from '../../design-system';
import { OrderListPagination } from '../orders/components/OrderListPagination';
import { CouponCardSkeleton } from './CouponCardSkeleton';
import {
  COUPON_OWNERS,
  couponDiscountText,
  couponFilters,
  couponOwnerText,
  couponState,
  couponStatus,
  couponTerms,
  couponUseText,
  type ListedCoupon,
} from './couponList';
import type { CouponListModel } from './useCouponList';

const SKELETON_ITEMS = ['c1', 'c2', 'c3'] as const;

/** The coupon list of admins (everyone's coupons: `owners`) and of sellers (their own). */
export function CouponListView<T extends ListedCoupon>({
  list,
  owners = false,
  notice,
  emptyMessage,
  busyCouponId,
  onOpen,
  onMenu,
}: {
  list: CouponListModel<T>;
  owners?: boolean;
  notice?: string | null;
  /** When there are no coupons at all. */
  emptyMessage: string;
  busyCouponId: string | null;
  onOpen: (coupon: T) => void;
  onMenu: (coupon: T) => void;
}) {
  const insets = useSafeAreaInsets();
  const { coupons, total, error, actionError, refresh, hasActiveFilters } = list;
  const skeleton = list.isLoading && coupons.length === 0 && !error;

  // Coming back from the form or a coupon; opening the screen already loads it.
  const openedRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (openedRef.current) void refresh();
      openedRef.current = true;
    }, [refresh]),
  );

  const status = filterGroup('Status', couponFilters(list.counts), list.filter, list.setFilter);
  const header = (
    <View style={styles.header}>
      <ListTop
        search={list.searchInput}
        onSearch={list.setSearchInput}
        placeholder={owners ? 'Search code or who made it' : 'Search code or description'}
        searchLabel="Search coupons"
        groups={owners ? [status, filterGroup('Made by', COUPON_OWNERS, list.owner, list.setOwner)] : [status]}
        count={total > 0 ? `${total} ${total === 1 ? 'coupon' : 'coupons'}` : undefined}
      />
      {notice ? (
        <AppCard variant="flat" style={styles.notice}>
          <AppText variant="bodySmall" color="success">
            {notice}
          </AppText>
        </AppCard>
      ) : null}
      {actionError ? (
        <ErrorState message={actionError} onAction={() => list.setActionError(null)} actionLabel="Dismiss" />
      ) : null}
      {error ? <ErrorState message={error} onAction={() => void refresh()} /> : null}
      {skeleton ? SKELETON_ITEMS.map((key) => <CouponCardSkeleton key={key} />) : null}
    </View>
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + spacing.xxl },
        coupons.length === 0 && !skeleton && styles.empty,
      ]}
      data={coupons}
      keyExtractor={(item, index) => item._id ?? `coupon-${index}`}
      renderItem={({ item }) => (
        <CouponCard coupon={item} owner={owners} busy={busyCouponId === item._id} onOpen={onOpen} onMenu={onMenu} />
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
            title={hasActiveFilters ? 'No coupons here' : 'No coupons yet'}
            message={hasActiveFilters ? 'Try another search or filter.' : emptyMessage}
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

function CouponCard<T extends ListedCoupon>({
  coupon,
  owner,
  busy,
  onOpen,
  onMenu,
}: {
  coupon: T;
  owner: boolean;
  busy: boolean;
  onOpen: (coupon: T) => void;
  onMenu: (coupon: T) => void;
}) {
  const madeBy = owner ? couponOwnerText(coupon) : '';
  return (
    <ListCard
      top
      title={coupon.couponCode?.trim() || 'Coupon'}
      status={couponState(coupon) === 'active' ? null : couponStatus(coupon)}
      busy={busy}
      onPress={() => onOpen(coupon)}
      onMenuPress={() => onMenu(coupon)}
      end={<ListAmount value={couponDiscountText(coupon)} lines={couponTerms(coupon)} />}
    >
      {madeBy ? <ListText>{madeBy}</ListText> : null}
      <ListText>{couponUseText(coupon)}</ListText>
    </ListCard>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  empty: { flexGrow: 1 },
  header: { gap: spacing.md, paddingBottom: spacing.md },
  notice: { backgroundColor: colors.successBg, borderColor: colors.successSoft },
  separator: { height: spacing.md },
});
