import { useCallback, useMemo, useRef, type ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { AppButton } from '../../../components/ui/AppButton';
import { BackToTopButton } from '../../../components/ui/BackToTopButton';
import { AppText } from '../../../components/ui/AppText';
import { ErrorState, SectionHeader } from '../../../components/ecommerce';
import { FadeInContent } from '../../../components/motion';
import {
  useMarketplaceFooterContentInset,
  useMarketplaceScrollHandler,
  marketplaceScrollProps,
} from '../../../app/navigation/marketplaceChrome';
import { colors, screenPaddingHorizontal, spacing } from '../../../design-system';
import type { ShoppingStackParamList } from '../../../app/navigation/types';
import type { Product } from '../../../services/types/product';
import { ProductGrid } from '../../products/components/ProductGrid';
import { navigateToCatalogListing } from '../../services/utils/serviceDetailNavigation';
import {
  useCategoryListing,
  type CategoryListingKind,
} from '../hooks/useCategoryListing';
import type { CategoryProductFilters } from '../hooks/usePaginatedCategoryProducts';
import { listingCount } from '../utils/categoryShelves';
import { CategoryChildChipBar, type CategoryChildChipOption } from './CategoryChildChipBar';

export interface CategoryProductsWithHeaderProps {
  filters: CategoryProductFilters;
  navigation: NativeStackNavigationProp<ShoppingStackParamList>;
  headerContent?: ReactElement | null;
  /** Primary page heading shown above tabs or products (e.g. subcategory name). */
  pageTitle?: string;
  /** Omit to show products without an extra section heading (e.g. when the parent title is already above). */
  productsSectionTitle?: string;
  tabs?: CategoryChildChipOption[];
  activeTabId?: string;
  onTabChange?: (tabId: string) => void;
  emptyMessage?: string;
  listingKind?: CategoryListingKind;
}

export function CategoryProductsWithHeader({
  filters,
  navigation,
  headerContent,
  pageTitle,
  productsSectionTitle,
  tabs = [],
  activeTabId,
  onTabChange,
  emptyMessage,
  listingKind = 'products',
}: CategoryProductsWithHeaderProps) {
  const resolvedEmptyMessage =
    emptyMessage ??
    (listingKind === 'services'
      ? 'No services found in this category yet.'
      : 'No products found in this category yet.');
  const footerInset = useMarketplaceFooterContentInset();
  const onMarketplaceScroll = useMarketplaceScrollHandler();

  const {
    products,
    isLoading,
    isRefreshing,
    isLoadingMore,
    hasMore,
    total,
    error,
    retry,
    loadMore,
  } = useCategoryListing(filters, listingKind);

  const listRef = useRef<FlatList<Product>>(null);
  const scrollToTop = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, []);
  // Only worth offering once the list is longer than a screen or two.
  const showBackToTop = !isLoading && products.length >= BACK_TO_TOP_MIN_ITEMS;

  const handleProductPress = useCallback(
    (product: Product) => {
      navigateToCatalogListing(navigation, product);
    },
    [navigation],
  );

  const count = isLoading
    ? null
    : listingCount(products.length, total, hasMore, listingKind === 'services' ? 'service' : 'product');
  const showTabs = tabs.length > 1 && activeTabId && onTabChange;

  const listHeader = useMemo(
    () => (
      <View style={styles.headerSection}>
        {headerContent}

        {pageTitle ? <SectionHeader title={pageTitle} style={styles.pageTitle} /> : null}

        {error && products.length > 0 ? (
          <Pressable style={styles.refreshBanner} onPress={() => void retry()}>
            <AppText variant="bodySmall" color="error">
              {error}
            </AppText>
            <AppText variant="bodySmall" style={styles.refreshBannerAction}>
              Retry
            </AppText>
          </Pressable>
        ) : null}

        {showTabs ? (
          <CategoryChildChipBar options={tabs} activeOptionId={activeTabId} onOptionChange={onTabChange} />
        ) : null}

        {productsSectionTitle ? (
          <SectionHeader title={productsSectionTitle} style={styles.productsHeader} />
        ) : null}

        {count ? (
          <AppText variant="bodySmall" color="textSecondary" style={styles.count}>
            {count}
          </AppText>
        ) : null}
      </View>
    ),
    [
      activeTabId,
      count,
      error,
      headerContent,
      onTabChange,
      pageTitle,
      products.length,
      productsSectionTitle,
      retry,
      showTabs,
      tabs,
    ],
  );

  if (error && products.length === 0 && !isRefreshing) {
    return (
      <View style={styles.errorState}>
        <ErrorState message={error} onAction={() => void retry()} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FadeInContent style={styles.content}>
        <ProductGrid
          listRef={listRef}
          products={products}
          onProductPress={handleProductPress}
          isLoading={isLoading}
          emptyMessage={resolvedEmptyMessage}
          ListHeaderComponent={listHeader}
          edgeToEdgeHeader
          cardLayout="plain"
          showSeller
          onScroll={onMarketplaceScroll}
          scrollEventThrottle={marketplaceScrollProps.scrollEventThrottle}
          contentInsetBottom={footerInset}
          ListFooterComponent={
            hasMore || showBackToTop ? (
              <View style={styles.loadMoreWrap}>
                {hasMore ? (
                <AppButton
                  label={
                    isLoadingMore
                      ? 'Loading...'
                      : listingKind === 'services'
                        ? 'Load More Services'
                        : 'Load More Products'
                  }
                  size="md"
                  shape="pill"
                  fullWidth
                  disabled={isLoadingMore}
                  onPress={() => void loadMore()}
                />
                ) : null}
                {showBackToTop ? <BackToTopButton onPress={scrollToTop} /> : null}
              </View>
            ) : null
          }
        />
      </FadeInContent>
    </View>
  );
}

const BACK_TO_TOP_MIN_ITEMS = 6;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
  },
  headerSection: {
    backgroundColor: colors.background,
  },
  pageTitle: {
    paddingHorizontal: screenPaddingHorizontal,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  productsHeader: {
    paddingHorizontal: screenPaddingHorizontal,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  count: {
    paddingHorizontal: screenPaddingHorizontal,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
    textAlign: 'right',
  },
  refreshBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
  },
  refreshBannerAction: {
    color: colors.textLink,
    fontWeight: '600',
  },
  loadMoreWrap: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  errorState: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
});
