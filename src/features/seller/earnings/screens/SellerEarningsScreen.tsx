import { useCallback, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SellerStackParamList } from '../../../../app/navigation/sellerTypes';
import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { ListAmount, ListCard, ListText } from '../../../../components/list/ListCard';
import { filterGroup, ListTop } from '../../../../components/list/ListTop';
import { AppText } from '../../../../components/ui/AppText';
import { colors, spacing } from '../../../../design-system';
import { AdminCommissionCardSkeleton } from '../../../admin/commission/components/AdminCommissionCardSkeleton';
import {
  AdminProductCardActionsMenu,
  type AdminProductCardActionId,
} from '../../../admin/product-management/components/AdminProductCardActionsMenu';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { OrderListPagination } from '../../../orders/components/OrderListPagination';
import { PayoutAccountCard } from '../../../payout/components/PayoutAccountCard';
import { useRequireSeller } from '../../hooks/useRequireSeller';
import { SellerEarningsSummary } from '../components/SellerEarningsSummary';
import { useSellerEarnings } from '../hooks/useSellerEarnings';
import { navigateToSellerEarningDetail } from '../navigation/sellerEarningsNavigation';
import type { SellerCommissionRecord } from '../types/sellerEarning';
import {
  earningActions,
  earningFilters,
  earningNotes,
  earningOwnOrderId,
  earningPayout,
  earningShare,
  earningSource,
  earningStatus,
  earningTitle,
  earningType,
} from '../utils/sellerEarningsList';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerEarnings'>;

const EARNINGS_RETURN_TO = authReturnTo.sellerEarnings();
const SKELETON_ITEMS = ['e1', 'e2', 'e3'] as const;

export function SellerEarningsScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized, sellerId } = useRequireSeller(EARNINGS_RETURN_TO);
  const [menuRow, setMenuRow] = useState<SellerCommissionRecord | null>(null);
  const list = useSellerEarnings(isAuthorized ? sellerId : undefined, route.params?.initialFilter);
  const { rows, total, error, refresh, hasActiveFilters } = list;

  // Coming back to the screen; opening it already loads the list.
  const openedRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (openedRef.current) void refresh();
      openedRef.current = true;
    }, [refresh]),
  );

  const openDetails = (record: SellerCommissionRecord) => {
    if (record._id) navigateToSellerEarningDetail(navigation, record._id, record);
  };
  const handleMenuAction = (action: AdminProductCardActionId) => {
    const orderId = menuRow ? earningOwnOrderId(menuRow) : undefined;
    if (action === 'view' && menuRow) openDetails(menuRow);
    if (action === 'preview' && orderId) navigation.navigate('SellerOrderDetail', { orderId });
    setMenuRow(null);
  };

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  const skeleton = list.isLoading && rows.length === 0 && !error;
  const header = (
    <View style={styles.header}>
      <PayoutAccountCard onPaid={() => void refresh()} />
      <SellerEarningsSummary
        payoutSummary={list.payoutSummary}
        summaryError={list.summaryError}
        onRetrySummary={() => void list.loadSummary()}
      />
      <ListTop
        search={list.searchInput}
        onSearch={list.setSearchInput}
        placeholder="Search product, order or customer"
        searchLabel="Search earnings"
        groups={[filterGroup('Show', earningFilters(list.counts), list.filter, list.setFilter)]}
        count={total > 0 ? `${total} ${total === 1 ? 'earning' : 'earnings'}` : undefined}
      />
      {error ? <ErrorState message={error} onAction={() => void refresh()} /> : null}
      {skeleton ? SKELETON_ITEMS.map((key) => <AdminCommissionCardSkeleton key={key} />) : null}
    </View>
  );

  return (
    <>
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
          const share = earningShare(item);
          const type = earningType(item);
          return (
            <ListCard
              top
              title={earningTitle(item)}
              status={earningStatus(item)}
              end={<ListAmount value={earningPayout(item)} lines={[type === 'Sale' ? undefined : type]} />}
              onPress={() => openDetails(item)}
              onMenuPress={() => setMenuRow(item)}
            >
              <ListText lines={2}>{earningSource(item)}</ListText>
              {share ? <ListText>{share}</ListText> : null}
              {earningNotes(item).map((note) => (
                <AppText key={note} variant="caption" color="warningText" style={styles.note}>
                  {note}
                </AppText>
              ))}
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
              message={hasActiveFilters ? 'Try another search or filter.' : "They'll show here after your first sale."}
            />
          )
        }
        refreshControl={
          <RefreshControl refreshing={list.isRefreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />

      <AdminProductCardActionsMenu
        visible={Boolean(menuRow)}
        productName={menuRow ? earningTitle(menuRow) : undefined}
        actions={menuRow ? earningActions(menuRow) : []}
        onClose={() => setMenuRow(null)}
        onSelect={handleMenuAction}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  empty: { flexGrow: 1 },
  header: { gap: spacing.md, paddingBottom: spacing.md },
  separator: { height: spacing.md },
  note: { fontWeight: '600' },
});
