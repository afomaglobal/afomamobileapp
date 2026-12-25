import { useCallback, useRef } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { filterGroup, ListTop, useHeaderAdd } from '../../../../components/list/ListTop';
import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { AppText } from '../../../../components/ui/AppText';
import { colors, spacing } from '../../../../design-system';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { OrderListSearchBar } from '../../../orders/components/OrderListSearchBar';
import { listingFilters } from '../../../seller/products/utils/sellerListings';
import { AdminProductCard } from '../components/AdminProductCard';
import { AdminProductCardActionsMenu } from '../components/AdminProductCardActionsMenu';
import { AdminProductCardSkeleton } from '../components/AdminProductCardSkeleton';
import { useAdminProductCardActions } from '../hooks/useAdminProductCardActions';
import { useAdminProductList } from '../hooks/useAdminProductList';
import type { AdminProductListItem } from '../types/adminProductManagement';
import {
  openAdminAddProductFlow,
  openAdminAddServiceFlow,
} from '../utils/adminListingHubNavigation';
import { AdminDisapproveReasonsSheet } from '../components/AdminDisapproveReasonsSheet';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminProductManagement'>;

const LIST_RETURN_TO = authReturnTo.adminProductManagement();
const SKELETON_ITEMS = ['s1', 's2', 's3'] as const;

export function AdminProductManagementScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAdmin(LIST_RETURN_TO);

  const lockedListingKind = route.params?.listingKind;
  const isServiceList = lockedListingKind === 'services';
  const isProductList = lockedListingKind === 'products';

  const handleCreateListing = useCallback(() => {
    if (isServiceList) {
      openAdminAddServiceFlow(navigation);
      return;
    }
    openAdminAddProductFlow(navigation);
  }, [isServiceList, navigation]);

  const {
    products,
    currentPage,
    totalPages,
    totalProducts,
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
  } = useAdminProductList(isAuthorized, route.params);

  // The filter may change while something is being saved.
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  const {
    menuProduct,
    approvalMenuProduct,
    menuActions,
    approvalMenuActions,
    openMenu,
    closeMenu,
    closeApprovalMenu,
    handleMenuAction,
    handleApprovalMenuAction,
    handleView,
    handleShow,
    busyProductId,
    disapproveProduct,
    closeDisapproveSheet,
    confirmDisapprove,
  } = useAdminProductCardActions(navigation, () => {
    void refreshRef.current();
  });

  const showSkeletonList = isLoading && products.length === 0 && !error;

  const renderItem = useCallback(
    ({ item }: { item: AdminProductListItem }) => (
      <View style={isLoading && styles.loadingRow}>
        <AdminProductCard
          product={item}
          onPress={handleView}
          onMenuPress={openMenu}
          onShow={handleShow}
          isBusy={Boolean(item._id && busyProductId === item._id)}
        />
      </View>
    ),
    [busyProductId, handleShow, handleView, isLoading, openMenu],
  );

  const countLabel =
    totalProducts > 0 ? `${totalProducts} ${isServiceList ? 'service' : 'product'}${totalProducts === 1 ? '' : 's'}` : undefined;

  useHeaderAdd(navigation, isServiceList ? 'Add service' : 'Add product', isAuthorized ? handleCreateListing : null);

  const listHeader = (
    <View style={styles.headerContent}>
      <ListTop
        search={searchInput}
        onSearch={setSearchInput}
        placeholder="Search name or seller"
        searchLabel={isServiceList ? 'Search services by name or seller' : 'Search products by name or seller'}
        groups={[filterGroup('Show', listingFilters(lockedListingKind ?? 'all', counts, true), filter, setFilter)]}
        count={countLabel}
      />

      {!lockedListingKind ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('AdminServiceTeamsSettings')}
          style={styles.serviceTeamsLink}
        >
          <Ionicons name="people-outline" size={18} color={colors.primary} />
          <AppText variant="bodySmall" color="textLink">
            Service hours & teams
          </AppText>
        </Pressable>
      ) : null}

      {error && products.length === 0 && !showSkeletonList ? (
        <ErrorState message={error} onAction={() => void refresh()} style={styles.inlineError} />
      ) : null}

      {error && products.length > 0 ? (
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
    products.length > 0 ? (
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
          renderItem={() => <AdminProductCardSkeleton />}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListHeaderComponent={listHeader}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      </>
    );
  }

  const emptyTitle = isServiceList
    ? hasActiveFilters || searchInput.trim()
      ? 'No matching services'
      : 'No services yet'
    : hasActiveFilters || searchInput.trim()
      ? 'No matching products'
      : 'No products found';

  const emptyMessage = isServiceList
    ? hasActiveFilters || searchInput.trim()
      ? 'Try a different search or filter.'
      : 'Platform services will appear here once sellers publish them.'
    : hasActiveFilters || searchInput.trim()
      ? 'Try a different search or filter.'
      : isProductList
        ? 'Platform products will appear here once sellers add inventory.'
        : 'Platform products will appear here once sellers add inventory.';

  return (
    <>
      <FlatList
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + spacing.xxl },
          products.length === 0 && styles.emptyContent,
        ]}
        data={products}
        keyExtractor={(item, index) => item._id ?? `admin-product-${index}`}
        renderItem={renderItem}
        extraData={busyProductId}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        ListEmptyComponent={
          !isLoading && !error ? (
            <EmptyState title={emptyTitle} message={emptyMessage} />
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
        visible={Boolean(menuProduct || approvalMenuProduct)}
        productName={
          approvalMenuProduct?.productName?.trim() ||
          menuProduct?.productName?.trim() ||
          'Untitled product'
        }
        actions={approvalMenuProduct ? approvalMenuActions : menuActions}
        onClose={() => {
          closeMenu();
          closeApprovalMenu();
        }}
        onSelect={approvalMenuProduct ? handleApprovalMenuAction : handleMenuAction}
      />

      <AdminDisapproveReasonsSheet
        visible={Boolean(disapproveProduct)}
        productName={disapproveProduct?.productName}
        busy={Boolean(disapproveProduct?._id) && busyProductId === disapproveProduct?._id}
        onClose={closeDisapproveSheet}
        onConfirm={(reasonIds) => void confirmDisapprove(reasonIds)}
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
  serviceTeamsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
  },
  inlineError: {
    alignSelf: 'stretch',
    marginHorizontal: 0,
  },
  loadingRow: {
    opacity: 0.6,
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
