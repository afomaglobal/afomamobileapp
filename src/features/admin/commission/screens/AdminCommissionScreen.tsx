import { useCallback, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { ListCard, ListLine, ListText } from '../../../../components/list/ListCard';
import { filterGroup, ListTop } from '../../../../components/list/ListTop';
import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { colors, spacing } from '../../../../design-system';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { OrderListPagination } from '../../../orders/components/OrderListPagination';
import { useRequireFullAccess } from '../../hooks/useRequireFullAccess';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { AdminProductCardActionsMenu } from '../../product-management/components/AdminProductCardActionsMenu';
import { AdminCommissionCardSkeleton } from '../components/AdminCommissionCardSkeleton';
import { AdminCommissionStatusSheet } from '../components/AdminCommissionStatusSheet';
import { AdminCommissionSummary } from '../components/AdminCommissionSummary';
import { useAdminCommissionCardActions } from '../hooks/useAdminCommissionCardActions';
import { useAdminCommissionList } from '../hooks/useAdminCommissionList';
import type { AdminCommissionDisplayRow } from '../types/adminCommission';
import {
  COMMISSION_PAYEES,
  commissionEarned,
  commissionFilters,
  commissionInitials,
  commissionNotes,
  commissionPayee,
  commissionPayout,
  commissionSource,
  commissionStatus,
} from '../utils/adminCommissionList';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminCommission'>;

const SKELETON_ITEMS = ['c1', 'c2', 'c3'] as const;

export function AdminCommissionScreen({ navigation, route }: Props) {
  const params = route.params;
  const insets = useSafeAreaInsets();
  const { isAuthorized, isLoading: isGateLoading } = useRequireFullAccess(authReturnTo.adminCommission(params));
  const [statusRow, setStatusRow] = useState<AdminCommissionDisplayRow | null>(null);
  const list = useAdminCommissionList(isAuthorized, params);
  const { rows, total, error, refresh, busyId, hasActiveFilters } = list;
  const { menuRow, menuActions, menuTitle, openMenu, closeMenu, handleView, handleMenuAction } =
    useAdminCommissionCardActions(navigation, { onPay: list.pay, onChangeStatus: setStatusRow });

  // Coming back from a payout; opening the screen already loads the list.
  const openedRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (openedRef.current) void refresh();
      openedRef.current = true;
    }, [refresh]),
  );

  if (isGateLoading || !isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  const skeleton = list.isLoading && rows.length === 0 && !error;
  const header = (
    <View style={styles.header}>
      <AdminCommissionSummary
        totalCommissionAmount={list.earned}
        summaryError={list.earnedError}
        onRetrySummary={() => void list.loadEarned()}
      />
      <AppButton label="Release Payouts" onPress={() => navigation.navigate('AdminReleasePayouts')} fullWidth />
      <ListTop
        search={list.searchInput}
        onSearch={list.setSearchInput}
        placeholder="Search payee, order or product"
        searchLabel="Search commissions"
        groups={[
          filterGroup('Payout', commissionFilters(list.counts), list.filter, list.setFilter),
          filterGroup('Payee', COMMISSION_PAYEES, list.payee, list.setPayee),
        ]}
        count={total > 0 ? `${total} ${total === 1 ? 'payout' : 'payouts'}` : undefined}
      />
      {list.actionError ? (
        <ErrorState message={list.actionError} actionLabel="Dismiss" onAction={list.clearActionError} />
      ) : null}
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
        keyExtractor={(item) => item.rowKey}
        renderItem={({ item }) => {
          const earned = commissionEarned(item);
          return (
            <ListCard
              title={item.recipientName}
              initials={commissionInitials(item)}
              status={commissionStatus(item)}
              busy={busyId === item.commissionId}
              onPress={() => handleView(item)}
              onMenuPress={() => openMenu(item)}
            >
              <ListLine value={commissionPayout(item)} hint={commissionPayee(item)} />
              {earned ? <ListText>{earned}</ListText> : null}
              <ListText lines={2}>{commissionSource(item)}</ListText>
              {commissionNotes(item).map((note) => (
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
              title={hasActiveFilters ? 'No commissions here' : 'No commissions yet'}
              message={
                hasActiveFilters
                  ? 'Try another search or filter.'
                  : 'Commission records will appear here once orders generate payouts.'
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

      <AdminProductCardActionsMenu
        visible={Boolean(menuRow)}
        productName={menuTitle}
        actions={menuActions}
        onClose={closeMenu}
        onSelect={handleMenuAction}
      />

      <AdminCommissionStatusSheet
        visible={Boolean(statusRow)}
        currentStatus={statusRow?.payoutStatus ?? 'Pending'}
        isUpdating={Boolean(statusRow && busyId === statusRow.commissionId)}
        onClose={() => setStatusRow(null)}
        onApply={(nextStatus) => {
          if (!statusRow) {
            return;
          }

          // An error shows above the list.
          void list.updateStatus(statusRow, nextStatus).then(() => setStatusRow(null));
        }}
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
