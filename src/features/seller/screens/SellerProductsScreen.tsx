import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { filterGroup, ListTop, useHeaderAdd } from '../../../components/list/ListTop';
import { EmptyState } from '../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { AppCard } from '../../../components/ui/AppCard';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import type { SellerStackParamList } from '../../../app/navigation/sellerTypes';
import { invalidateMarketplaceCatalog } from '../../../services/cache/marketplaceCatalogInvalidation';
import type { Product } from '../../../services/types/product';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { SellerSetupProgress } from '../components/SellerSetupProgress';
import { useRequireSeller } from '../hooks/useRequireSeller';
import { useSellerProfile } from '../hooks/useSellerProfile';
import { AdminProductCardSkeleton } from '../../admin/product-management/components/AdminProductCardSkeleton';
import { OrderListSearchBar } from '../../orders/components/OrderListSearchBar';
import { SellerProductCard } from '../products/components/SellerProductCard';
import { SellerProductCardActionsMenu } from '../products/components/SellerProductCardActionsMenu';
import { PriceStockSheet } from '../products/components/PriceStockSheet';
import { useSellerProductCardActions } from '../products/hooks/useSellerProductCardActions';
import { useSellerProducts } from '../products/hooks/useSellerProducts';
import {
  openSellerAddProductFlow,
  openSellerAddServiceFlow,
  openSellerProductTypeSelection,
} from '../products/utils/sellerProductCreationNavigation';
import { listingFilters, priceStockRows } from '../products/utils/sellerListings';
import {
  getSellerListingBlock,
  SELLER_LISTING_UNAVAILABLE_MESSAGE,
  SELLER_PRODUCT_CREATION_BLOCKED_MESSAGE,
} from '../utils/sellerProductGate';
import {
  isSellerSetupFlowComplete,
} from '../utils/sellerSetupSections';
import { navigateToSellerSetupHub } from '../utils/sellerSetupNavigation';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerProducts'>;

const PRODUCTS_RETURN_TO = authReturnTo.sellerProducts();
const KINDS = [
  { value: 'all' as const, label: 'Products and Services' },
  { value: 'products' as const, label: 'Products' },
  { value: 'services' as const, label: 'Services' },
];
const SKELETON_ITEMS = ['s1', 's2', 's3'] as const;

export function SellerProductsScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized, sellerId } = useRequireSeller(PRODUCTS_RETURN_TO);
  const { profile } = useSellerProfile(isAuthorized ? sellerId : undefined);

  const {
    products,
    counts,
    totalProducts,
    currentPage,
    totalPages,
    isLoading,
    isRefreshing,
    error,
    searchInput,
    setSearchInput,
    filter,
    setFilter,
    hasActiveFilters,
    listingKind,
    setListingKind,
    refresh,
    goToPreviousPage,
    goToNextPage,
    canGoPrevious,
    canGoNext,
  } = useSellerProducts(
    isAuthorized ? sellerId : undefined,
    route.params?.listingKind ?? 'all',
    route.params?.initialFilter,
  );

  const lockedListingKind = route.params?.listingKind;
  const listContext: 'all' | 'products' | 'services' = lockedListingKind ?? listingKind;
  const isServiceList = listContext === 'services';
  const isProductList = listContext === 'products';
  const showListingKindTabs = !lockedListingKind;

  useEffect(() => {
    if (lockedListingKind) {
      setListingKind(lockedListingKind);
    }
  }, [lockedListingKind, setListingKind]);

  const {
    menuProduct,
    menuActions,
    openMenu,
    closeMenu,
    handleMenuAction,
    handleEdit,
    handleToggleActive,
    busyProductId,
  } = useSellerProductCardActions(navigation, () => {
    void refresh();
  });

  const setupComplete = isSellerSetupFlowComplete(profile?.profileSetup, profile);
  const listingBlock = getSellerListingBlock(profile);
  const canCreate = listingBlock === null;
  const unavailable = listingBlock === 'unavailable';
  const showSkeletonList = isLoading && products.length === 0 && !error;

  // Only when the screen is opened: changing a filter loads its own first page.
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useFocusEffect(
    useCallback(() => {
      if (isAuthorized && sellerId) {
        void refreshRef.current();
      }
    }, [isAuthorized, sellerId]),
  );

  const [quickEdit, setQuickEdit] = useState<{ product: Product; focus: 'price' | 'quantity' } | null>(null);
  const openQuickEdit = useCallback(
    (product: Product, focus: 'price' | 'quantity') => {
      // No options added yet: that is done in the form.
      if (!priceStockRows(product).length) {
        handleEdit(product);
        return;
      }
      setQuickEdit({ product, focus });
    },
    [handleEdit],
  );

  const handleContinueSetup = () => {
    navigateToSellerSetupHub(navigation);
  };

  const handleCreateProduct = () => {
    if (listContext === 'services') {
      void openSellerAddServiceFlow(navigation, profile, sellerId);
      return;
    }

    if (listContext === 'products') {
      openSellerAddProductFlow(navigation, profile);
      return;
    }

    openSellerProductTypeSelection(navigation, profile);
  };

  const renderItem = useCallback(
    ({ item }: { item: Product }) => (
      <View style={isLoading && styles.loadingRow}>
        <SellerProductCard
          product={item}
          onPress={handleEdit}
          onMenuPress={openMenu}
          onQuickEdit={openQuickEdit}
          onShow={handleToggleActive}
          isBusy={Boolean(item._id && busyProductId === item._id)}
        />
      </View>
    ),
    [busyProductId, handleEdit, handleToggleActive, isLoading, openMenu, openQuickEdit],
  );

  const setupBanner = !setupComplete ? (
    <AppCard variant="flat">
      <SellerSetupProgress profile={profile} profileSetup={profile?.profileSetup} onContinue={handleContinueSetup} />
    </AppCard>
  ) : null;

  const countLabel = useMemo(() => {
    if (totalProducts <= 0) {
      return null;
    }

    const noun = isServiceList ? 'service' : isProductList ? 'product' : 'listing';
    const nounPlural = isServiceList ? 'services' : isProductList ? 'products' : 'listings';

    return `${totalProducts} ${totalProducts === 1 ? noun : nounPlural}`;
  }, [isProductList, isServiceList, totalProducts]);

  const changeKind = (kind: typeof listingKind) => {
    setListingKind(kind);
    // Services have no stock filter.
    if (kind === 'services' && filter === 'low') setFilter('all');
  };

  useHeaderAdd(navigation, isServiceList ? 'Add service' : 'Add listing', canCreate ? handleCreateProduct : null);

  const listHeader = (
    <View style={styles.headerContent}>
      {setupBanner}

      <ListTop
        search={searchInput}
        onSearch={setSearchInput}
        placeholder="Search name or SKU"
        searchLabel={
          isServiceList ? 'Search services by name' : isProductList ? 'Search products by name' : 'Search listings by name'
        }
        groups={[
          filterGroup('Show', listingFilters(listContext, counts), filter, setFilter),
          ...(showListingKindTabs ? [filterGroup('Listings', KINDS, listingKind, changeKind)] : []),
        ]}
        count={countLabel ?? undefined}
      />

      {!canCreate ? (
        <AppText variant="caption" color="textMuted">
          {unavailable ? SELLER_LISTING_UNAVAILABLE_MESSAGE : SELLER_PRODUCT_CREATION_BLOCKED_MESSAGE}
        </AppText>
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

  const emptyTitle = hasActiveFilters
    ? isServiceList
      ? 'No matching services'
      : isProductList
        ? 'No matching products'
        : 'No matching listings'
    : isServiceList
      ? 'No services yet'
      : isProductList
        ? 'No products yet'
        : 'No listings yet';

  const emptyMessage = hasActiveFilters || searchInput.trim()
    ? 'Try a different search or filter.'
    : isServiceList
      ? canCreate
        ? 'Add your first bookable service. Customers will see it after review.'
        : unavailable
          ? SELLER_LISTING_UNAVAILABLE_MESSAGE
          : 'Complete shop setup to start adding services.'
      : canCreate
        ? 'Start building your inventory by adding your first product.'
        : unavailable
          ? SELLER_LISTING_UNAVAILABLE_MESSAGE
          : 'Complete shop setup to start adding products.';

  const emptyActionLabel = !hasActiveFilters && !unavailable
    ? isServiceList
      ? canCreate
        ? 'Add Service'
        : 'Continue Setup'
      : canCreate
        ? 'Add Product'
        : 'Continue Setup'
    : undefined;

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
        keyExtractor={(item, index) => item._id ?? `seller-product-${index}`}
        renderItem={renderItem}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        ListEmptyComponent={
          !isLoading && !error ? (
            <EmptyState
              title={emptyTitle}
              message={emptyMessage}
              actionLabel={emptyActionLabel}
              onAction={
                !hasActiveFilters
                  ? canCreate
                    ? handleCreateProduct
                    : handleContinueSetup
                  : undefined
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

      <SellerProductCardActionsMenu
        visible={Boolean(menuProduct)}
        productName={menuProduct?.productName?.trim() || 'Untitled product'}
        actions={menuActions}
        onClose={closeMenu}
        onSelect={handleMenuAction}
      />

      {quickEdit ? (
        <PriceStockSheet
          key={quickEdit.product._id}
          product={quickEdit.product}
          focus={quickEdit.focus}
          onClose={() => setQuickEdit(null)}
          onSaved={() => {
            invalidateMarketplaceCatalog({ productId: quickEdit.product._id, productSlug: quickEdit.product.slug });
            setQuickEdit(null);
            void refresh();
          }}
        />
      ) : null}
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
