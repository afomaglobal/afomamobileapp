import { useCallback } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { filterGroup, ListTop, useHeaderAdd } from '../../../../components/list/ListTop';
import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { AppText } from '../../../../components/ui/AppText';
import { colors, spacing } from '../../../../design-system';
import { OrderListSearchBar } from '../../../orders/components/OrderListSearchBar';
import { AdminProductCardActionsMenu } from '../../product-management/components/AdminProductCardActionsMenu';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { AdminSellerCard } from '../components/AdminSellerCard';
import { AdminSellerCardSkeleton } from '../components/AdminSellerCardSkeleton';
import { useAdminSellerCardActions } from '../hooks/useAdminSellerCardActions';
import { useAdminSellerList } from '../hooks/useAdminSellerList';
import type { AdminSellerListItem } from '../types/adminSellerManagement';
import { sellerFilters, shopName } from '../utils/adminSellerList';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminSellerManagement'>;

const LIST_RETURN_TO = authReturnTo.adminSellerManagement();
const SKELETON_ITEMS = ['s1', 's2', 's3'] as const;

export function AdminSellerManagementScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAdmin(LIST_RETURN_TO);

  const {
    sellers,
    currentPage,
    totalPages,
    totalSellers,
    isLoading,
    isRefreshing,
    error,
    searchInput,
    setSearchInput,
    filter,
    setFilter,
    counts,
    hasActiveFilters,
    actionError,
    clearActionError,
    refresh,
    goToPreviousPage,
    goToNextPage,
    canGoPrevious,
    canGoNext,
  } = useAdminSellerList(isAuthorized, route.params?.initialFilter);

  const {
    menuSeller,
    menuActions,
    openMenu,
    closeMenu,
    handleMenuAction,
    handleView,
    handleShop,
    busySellerId,
  } = useAdminSellerCardActions(navigation, () => {
    void refresh();
  });

  const showSkeletonList = isLoading && sellers.length === 0 && !error;

  const renderItem = useCallback(
    ({ item }: { item: AdminSellerListItem }) => (
      <AdminSellerCard
        seller={item}
        onPress={handleView}
        onMenuPress={openMenu}
        onShop={handleShop}
        isBusy={Boolean(item._id && busySellerId === item._id)}
      />
    ),
    [busySellerId, handleShop, handleView, openMenu],
  );

  useHeaderAdd(navigation, 'Add seller', isAuthorized ? () => navigation.navigate('AdminCreateSeller') : null);

  const listHeader = (
    <View style={styles.headerContent}>
      <ListTop
        search={searchInput}
        onSearch={setSearchInput}
        placeholder="Search name, shop or email"
        searchLabel="Search sellers by name, shop, or email"
        groups={[filterGroup('Show', sellerFilters(counts), filter, setFilter)]}
        count={totalSellers > 0 ? `${totalSellers} ${totalSellers === 1 ? 'seller' : 'sellers'}` : undefined}
      />

      {actionError ? (
        <ErrorState
          message={actionError}
          actionLabel="Dismiss"
          onAction={clearActionError}
          style={styles.inlineError}
        />
      ) : null}

      {error && sellers.length === 0 && !showSkeletonList ? (
        <ErrorState message={error} onAction={() => void refresh()} style={styles.inlineError} />
      ) : null}

      {error && sellers.length > 0 ? (
        <ErrorState
          message={error}
          actionLabel="Retry"
          onAction={() => void refresh()}
          style={styles.inlineError}
        />
      ) : null}
    </View>
  );

  const listFooter =
    sellers.length > 0 ? (
      <View style={styles.pagination}>
        <Pressable
          accessibilityRole="button"
          onPress={goToPreviousPage}
          disabled={!canGoPrevious}
          style={[styles.paginationButton, !canGoPrevious && styles.paginationButtonDisabled]}
        >
          <AppText variant="bodySmall" color={canGoPrevious ? 'textLink' : 'textMuted'}>
            Previous
          </AppText>
        </Pressable>

        <AppText variant="bodySmall" color="textSecondary">
          Page {currentPage} of {totalPages}
        </AppText>

        <Pressable
          accessibilityRole="button"
          onPress={goToNextPage}
          disabled={!canGoNext}
          style={[styles.paginationButton, !canGoNext && styles.paginationButtonDisabled]}
        >
          <AppText variant="bodySmall" color={canGoNext ? 'textLink' : 'textMuted'}>
            Next
          </AppText>
        </Pressable>
      </View>
    ) : null;

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  if (showSkeletonList) {
    return (
      <>
        <FlatList
          style={styles.screen}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + spacing.xxl },
          ]}
          data={SKELETON_ITEMS}
          keyExtractor={(item) => item}
          renderItem={() => <AdminSellerCardSkeleton />}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListHeaderComponent={listHeader}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      </>
    );
  }

  return (
    <>
      <FlatList
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + spacing.xxl },
          sellers.length === 0 && styles.emptyContent,
        ]}
        data={sellers}
        keyExtractor={(item, index) => item._id ?? `admin-seller-${index}`}
        renderItem={renderItem}
        extraData={busySellerId}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        ListEmptyComponent={
          !isLoading && !error ? (
            <EmptyState
              title="No sellers found"
              message={
                hasActiveFilters
                  ? 'Try another search or filter.'
                  : 'Sellers will appear here once they register on the platform.'
              }
            />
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

      <AdminProductCardActionsMenu
        visible={Boolean(menuSeller)}
        productName={menuSeller ? shopName(menuSeller) : undefined}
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
  separator: {
    height: spacing.md,
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.lg,
  },
  paginationButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  paginationButtonDisabled: {
    opacity: 0.5,
  },
});
