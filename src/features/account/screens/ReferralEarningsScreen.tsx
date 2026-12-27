import { useCallback, useEffect, useRef } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ShoppingStackParamList } from '../../../app/navigation/types';
import { EmptyState } from '../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { ListAmount, ListCard, ListText } from '../../../components/list/ListCard';
import { filterGroup, ListTop } from '../../../components/list/ListTop';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import { AdminCommissionCardSkeleton } from '../../admin/commission/components/AdminCommissionCardSkeleton';
import { useAuth } from '../../auth/hooks/useAuth';
import { useRequireAuth } from '../../auth/hooks/useRequireAuth';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { resolveAuthUserId } from '../../auth/utils/resolveAuthUserId';
import { OrderListPagination } from '../../orders/components/OrderListPagination';
import { PayoutAccountCard } from '../../payout/components/PayoutAccountCard';
import { ReferralEarningsContextCard } from '../referral-earnings/components/ReferralEarningsContextCard';
import { ReferralEarningsSummaryCard } from '../referral-earnings/components/ReferralEarningsSummaryCard';
import { useReferralEarnings } from '../referral-earnings/hooks/useReferralEarnings';
import { navigateToReferralEarningDetail } from '../referral-earnings/navigation/referralEarningsNavigation';
import {
  affiliateEarnedFrom,
  affiliateEarningHold,
  affiliateEarningSource,
  affiliateEarningStatus,
  affiliateEarningTitle,
  affiliateFilters,
} from '../referral-earnings/utils/referralEarningsList';
import { formatReferralAmount } from '../utils/referralEarningsDisplay';

type Props = NativeStackScreenProps<ShoppingStackParamList, 'ReferralEarnings'>;

const REFERRAL_EARNINGS_RETURN_TO = authReturnTo.referralEarnings();
const SKELETON_ITEMS = ['r1', 'r2', 'r3'] as const;

/** What an affiliate earns, or what others earned before referral pay ended. */
export function ReferralEarningsScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAuth(REFERRAL_EARNINGS_RETURN_TO);
  const { user, role } = useAuth();
  const isAffiliate = role === 'affiliate';
  const linkedFilter = route.params?.payoutStatus ?? '';
  const list = useReferralEarnings(isAuthorized ? resolveAuthUserId(user) : undefined, linkedFilter);
  const { rows, total, error, refresh, hasActiveFilters, setFilter } = list;

  useEffect(() => setFilter(linkedFilter), [linkedFilter, setFilter]);

  // Coming back to the screen; opening it already loads the list.
  const openedRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (openedRef.current) void refresh();
      openedRef.current = true;
    }, [refresh]),
  );

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  const skeleton = list.isLoading && rows.length === 0 && !error;
  const header = (
    <View style={styles.header}>
      <ReferralEarningsContextCard isAffiliate={isAffiliate} />
      {rows.length > 0 || hasActiveFilters ? <PayoutAccountCard onPaid={() => void refresh()} /> : null}
      <ReferralEarningsSummaryCard summary={list.summary} />
      <ListTop
        search={list.searchInput}
        onSearch={list.setSearchInput}
        placeholder="Search product, shop or order"
        searchLabel="Search earnings"
        groups={[filterGroup('Show', affiliateFilters(list.counts), list.filter, setFilter)]}
        count={total > 0 ? `${total} ${total === 1 ? 'earning' : 'earnings'}` : undefined}
      />
      {error ? <ErrorState message={error} onAction={() => void refresh()} /> : null}
      {skeleton ? SKELETON_ITEMS.map((key) => <AdminCommissionCardSkeleton key={key} />) : null}
    </View>
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + spacing.xxl },
        rows.length === 0 && !skeleton && styles.empty,
      ]}
      data={rows}
      keyExtractor={(item, index) => item._id ?? `earning-${index}`}
      renderItem={({ item }) => {
        const title = affiliateEarningTitle(item);
        const amount = formatReferralAmount(item);
        const hold = affiliateEarningHold(item);
        const status = affiliateEarningStatus(item);
        return (
          <ListCard
            top
            title={title}
            status={status}
            end={<ListAmount value={amount} lines={[affiliateEarnedFrom(item)]} />}
            accessibilityLabel={`${title}, ${amount}, ${status.label}`}
            onPress={() => {
              if (item._id) navigateToReferralEarningDetail(navigation, item._id, item);
            }}
          >
            <ListText>{affiliateEarningSource(item)}</ListText>
            {hold ? (
              <AppText variant="caption" color="warningText" style={styles.hold}>
                {hold}
              </AppText>
            ) : null}
          </ListCard>
        );
      }}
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
            title={hasActiveFilters ? 'No earnings here' : 'No earnings yet'}
            message={
              hasActiveFilters
                ? 'Try another search or filter.'
                : isAffiliate
                  ? "They'll show here after the first order through your link or coupon."
                  : 'Referral rewards for shoppers and sellers have ended.'
            }
          />
        )
      }
      refreshControl={
        <RefreshControl refreshing={list.isRefreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />
      }
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  empty: { flexGrow: 1 },
  header: { gap: spacing.md, paddingBottom: spacing.md },
  separator: { height: spacing.md },
  hold: { fontWeight: '600' },
});
