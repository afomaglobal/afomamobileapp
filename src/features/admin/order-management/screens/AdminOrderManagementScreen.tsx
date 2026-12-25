import { useCallback } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { filterGroup, ListDay, ListTop } from '../../../../components/list/ListTop';
import { AppText } from '../../../../components/ui/AppText';
import { colors, spacing } from '../../../../design-system';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { OrderListPagination } from '../../../orders/components/OrderListPagination';
import { OrderListSearchBar } from '../../../orders/components/OrderListSearchBar';
import { orderDay, orderFilters } from '../../../orders/utils/orderList';
import { useOrderScope } from '../../../orders/hooks/useOrderScope';
import { AdminOrderCard } from '../components/AdminOrderCard';
import { useAdminOrderList } from '../hooks/useAdminOrderList';
import type { AdminOrderListItem } from '../types/adminOrderManagement';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminOrderManagement'>;

const LIST_RETURN_TO = authReturnTo.adminOrderManagement();

export function AdminOrderManagementScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAdmin(LIST_RETURN_TO);

  const { scope, scopeGroups } = useOrderScope(route.params);

  const {
    orders,
    currentPage,
    totalPages,
    totalOrders,
    isLoading,
    isRefreshing,
    error,
    searchInput,
    setSearchInput,
    filter,
    setFilter,
    counts,
    hasActiveFilters,
    refresh,
    goToPreviousPage,
    goToNextPage,
    canGoPrevious,
    canGoNext,
  } = useAdminOrderList(isAuthorized, route.params?.initialFilter, scope);

  const handleOrderPress = useCallback(
    (order: AdminOrderListItem) => {
      if (!order._id) {
        return;
      }

      navigation.navigate('AdminOrderDetail', {
        orderId: order._id,
        initialOrder: order,
      });
    },
    [navigation],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: AdminOrderListItem; index: number }) => {
      const { day } = orderDay(item.createdAt);
      return (
        <>
          {index && day === orderDay(orders[index - 1]?.createdAt).day ? null : <ListDay label={day} />}
          <AdminOrderCard order={item} onPress={handleOrderPress} />
        </>
      );
    },
    [handleOrderPress, orders],
  );

  const listHeader = (
    <View style={styles.headerContent}>
      <ListTop
        search={searchInput}
        onSearch={setSearchInput}
        placeholder="Buyer, seller or order no."
        searchLabel="Search orders by buyer, seller or order number"
        groups={[filterGroup('Show', orderFilters(counts), filter, setFilter), ...scopeGroups]}
        count={totalOrders > 0 ? `${totalOrders} ${totalOrders === 1 ? 'order' : 'orders'}` : undefined}
      />

      {error && orders.length > 0 ? (
        <ErrorState message={error} onAction={() => void refresh()} style={styles.inlineError} />
      ) : null}

      {isLoading && orders.length === 0 && !error ? (
        <View style={styles.inlineLoading}>
          <ActivityIndicator size="small" color={colors.primary} />
          <AppText variant="bodySmall" color="textSecondary">
            Loading orders...
          </AppText>
        </View>
      ) : null}
    </View>
  );

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + spacing.xxl },
        orders.length === 0 && styles.emptyContent,
      ]}
      data={orders}
      keyExtractor={(item, index) => item._id ?? `admin-order-${index}`}
      renderItem={renderItem}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListHeaderComponent={listHeader}
      ListFooterComponent={
        orders.length > 0 ? (
          <OrderListPagination
            currentPage={currentPage}
            totalPages={totalPages}
            canGoPrevious={canGoPrevious}
            canGoNext={canGoNext}
            isLoading={isLoading}
            onPrevious={goToPreviousPage}
            onNext={goToNextPage}
          />
        ) : null
      }
      ListEmptyComponent={
        !isLoading && !error ? (
          <EmptyState
            title="No orders found"
            message={
              hasActiveFilters || scopeGroups.length || searchInput.trim()
                ? 'Try adjusting your search or filter.'
                : 'Platform orders will appear here once customers checkout.'
            }
          />
        ) : error && orders.length === 0 ? (
          <ErrorState message={error} onAction={() => void refresh()} style={styles.inlineError} />
        ) : null
      }
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => void refresh()}
          tintColor={colors.primary}
        />
      }
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
  },
  emptyContent: {
    flexGrow: 1,
  },
  headerContent: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  inlineError: {
    alignSelf: 'stretch',
    marginHorizontal: 0,
  },
  inlineLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  separator: {
    height: spacing.md,
  },
});
