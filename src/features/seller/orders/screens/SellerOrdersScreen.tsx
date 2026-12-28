import { useCallback, useLayoutEffect } from 'react';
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
import type { SellerStackParamList } from '../../../../app/navigation/sellerTypes';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { useRequireSeller } from '../../hooks/useRequireSeller';
import { OrderListPagination } from '../../../orders/components/OrderListPagination';
import { OrderListSearchBar } from '../../../orders/components/OrderListSearchBar';
import { orderDay, orderFilters } from '../../../orders/utils/orderList';
import { useOrderScope } from '../../../orders/hooks/useOrderScope';
import { SellerEventFilter } from '../components/SellerEventFilter';
import { SellerOrderCard } from '../components/SellerOrderCard';
import { useSellerOrders } from '../hooks/useSellerOrders';
import type { SellerOrderFilter, SellerOrderSummary } from '../types/sellerOrder';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerOrders'>;

const ORDERS_RETURN_TO = authReturnTo.sellerOrders();

export function SellerOrdersScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized, sellerId } = useRequireSeller(ORDERS_RETURN_TO);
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
    counts,
    events,
    eventKey,
    setEventKey,
    hasActiveFilters: hasListFilters,
    applyFilter,
    refresh,
    goToPreviousPage,
    goToNextPage,
    canGoPrevious,
    canGoNext,
  } = useSellerOrders(isAuthorized ? sellerId : undefined, route.params?.initialFilter, scope);
  const hasActiveFilters = hasListFilters || scopeGroups.length > 0;
  const isProducts = scope.type === 'products';

  // Named after what is listed, as on the website.
  useLayoutEffect(() => {
    navigation.setOptions({
      title: filter === 'appointments' ? 'Service Orders' : isProducts ? 'Product Orders' : 'All Orders',
    });
  }, [filter, isProducts, navigation]);

  const handleOrderPress = useCallback(
    (order: SellerOrderSummary) => {
      if (!order._id) {
        return;
      }

      navigation.navigate('SellerOrderDetail', {
        orderId: order._id,
        initialOrder: order,
      });
    },
    [navigation],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: SellerOrderSummary; index: number }) => {
      const { day } = orderDay(item.createdAt);
      return (
        <>
          {index && day === orderDay(orders[index - 1]?.createdAt).day ? null : <ListDay label={day} />}
          <SellerOrderCard order={item} onPress={handleOrderPress} />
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
        placeholder="Buyer or order no."
        searchLabel="Search orders by buyer or order number"
        groups={[
          filterGroup<SellerOrderFilter>(
            'Show',
            [
              ...orderFilters(counts),
              ...(isProducts
                ? []
                : [{ value: 'appointments' as const, label: 'Appointments', count: counts?.appointments }]),
            ],
            filter,
            applyFilter,
          ),
          ...scopeGroups,
        ]}
        count={totalOrders > 0 ? `${totalOrders} ${totalOrders === 1 ? 'order' : 'orders'}` : undefined}
      />

      {sellerId && filter === 'appointments' && events.length > 0 ? (
        <SellerEventFilter
          sellerId={sellerId}
          events={events}
          selectedKey={eventKey}
          onSelect={setEventKey}
        />
      ) : null}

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
      keyExtractor={(item, index) => item._id ?? `seller-order-${index}`}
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
            title={hasActiveFilters ? 'No matching orders' : 'No orders received'}
            message={
              hasActiveFilters || searchInput.trim()
                ? 'Try adjusting your search or filter.'
                : 'Orders from customers will appear here once they checkout.'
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
