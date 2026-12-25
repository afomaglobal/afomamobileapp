import { useCallback } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { navigateToHomeTab } from '../../../app/navigation/shoppingNavigation';
import {
  marketplaceScrollProps,
  useMarketplaceScrollHandler,
} from '../../../app/navigation/marketplaceChrome';
import type { ShoppingStackParamList } from '../../../app/navigation/types';
import { EmptyState } from '../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { filterGroup, ListDay, ListTop } from '../../../components/list/ListTop';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import type { OrderSummary } from '../../../services/types/order';
import { useAuth } from '../../auth/hooks/useAuth';
import { useRequireAuth } from '../../auth/hooks/useRequireAuth';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { resolveAuthUserId } from '../../auth/utils/resolveAuthUserId';
import { BuyerOrderCard } from '../components/BuyerOrderCard';
import { OrderListPagination } from '../components/OrderListPagination';
import { useOrders } from '../hooks/useOrders';
import { orderDay, orderFilters, type OrderFilter } from '../utils/orderList';

type Props = NativeStackScreenProps<ShoppingStackParamList, 'Orders'>;

const ORDERS_RETURN_TO = authReturnTo.orders();
// Nothing waits for the buyer, so no count is red.
const filtersOf = (counts: Parameters<typeof orderFilters>[0]) =>
  orderFilters(counts).map(({ value, label, count }) => ({ value, label, count }));

export function OrdersScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const onMarketplaceScroll = useMarketplaceScrollHandler();
  const { user } = useAuth();
  const { isAuthorized } = useRequireAuth(ORDERS_RETURN_TO);
  const {
    orders,
    totalOrders,
    totalPages,
    currentPage,
    counts,
    filter,
    setFilter,
    searchInput,
    setSearchInput,
    hasActiveFilters,
    isLoading,
    isRefreshing,
    error,
    refresh,
    goToPreviousPage,
    goToNextPage,
    canGoPrevious,
    canGoNext,
  } = useOrders(isAuthorized ? resolveAuthUserId(user) : undefined);

  const handleOrderPress = useCallback(
    (order: OrderSummary) => {
      if (order._id) {
        navigation.navigate('OrderDetail', { orderId: order._id, initialOrder: order });
      }
    },
    [navigation],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: OrderSummary; index: number }) => {
      const { day } = orderDay(item.createdAt);
      return (
        <>
          {index && day === orderDay(orders[index - 1]?.createdAt).day ? null : <ListDay label={day} />}
          <BuyerOrderCard order={item} onPress={handleOrderPress} />
        </>
      );
    },
    [handleOrderPress, orders],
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
      keyExtractor={(item, index) => item._id ?? `order-${index}`}
      renderItem={renderItem}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListHeaderComponent={
        <View style={styles.headerContent}>
          <ListTop
            search={searchInput}
            onSearch={setSearchInput}
            placeholder="Product or order no."
            searchLabel="Search your orders by product or order number"
            groups={[filterGroup<OrderFilter>('Show', filtersOf(counts), filter, setFilter)]}
            count={totalOrders > 0 ? `${totalOrders} ${totalOrders === 1 ? 'order' : 'orders'}` : undefined}
          />
          {error ? <ErrorState message={error} onAction={refresh} style={styles.error} /> : null}
          {isLoading && orders.length === 0 && !error ? (
            <View style={styles.loading}>
              <ActivityIndicator size="small" color={colors.primary} />
              <AppText variant="bodySmall" color="textSecondary">
                Loading orders...
              </AppText>
            </View>
          ) : null}
        </View>
      }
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
        isLoading || error ? null : hasActiveFilters ? (
          <EmptyState
            title="No matching orders"
            message="Try another search or filter."
            actionLabel="Clear Filters"
            onAction={() => {
              setFilter('all');
              setSearchInput('');
            }}
          />
        ) : (
          <EmptyState
            title="No orders yet"
            message="When you place an order, it will appear here."
            actionLabel="Continue Shopping"
            onAction={() => navigateToHomeTab(navigation)}
          />
        )
      }
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refresh} tintColor={colors.primary} />}
      onScroll={onMarketplaceScroll}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      {...marketplaceScrollProps}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  emptyContent: { flexGrow: 1 },
  headerContent: { gap: spacing.md, paddingBottom: spacing.md },
  error: { alignSelf: 'stretch', marginHorizontal: 0 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  separator: { height: spacing.md },
});
