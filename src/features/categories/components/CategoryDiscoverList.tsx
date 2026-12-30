import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import {
  marketplaceScrollProps,
  useMarketplaceFooterContentInset,
  useMarketplaceScrollHandler,
} from '../../../app/navigation/marketplaceChrome';
import { ErrorState } from '../../../components/ecommerce';
import { AppText } from '../../../components/ui/AppText';
import { colors, screenPaddingHorizontal, spacing } from '../../../design-system';
import type { Category } from '../../../services/types/category';
import type { Product } from '../../../services/types/product';
import { ProductGridSkeleton } from '../../products/components/ProductGridSkeleton';
import { useCategoryShelves } from '../hooks/useCategoryShelves';
import { getCategoryRouteId } from '../utils/categoryNavigation';
import { CategoryCircles } from './CategoryCircles';
import { CategoryShelf } from './CategoryShelf';

export interface CategoryDiscoverListProps {
  categories: Category[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onCategoryPress: (category: Category) => void;
  onSubCategoryPress: (category: Category, subCategory: Category) => void;
  onProductPress: (product: Product) => void;
}

/** The categories screen, as on the website: small round pictures of all of them, then a few products of each. */
export function CategoryDiscoverList({
  categories,
  isLoading,
  error,
  onRetry,
  onCategoryPress,
  onSubCategoryPress,
  onProductPress,
}: CategoryDiscoverListProps) {
  const footerInset = useMarketplaceFooterContentInset();
  const onMarketplaceScroll = useMarketplaceScrollHandler();
  const { shelves, isLoading: isLoadingShelves } = useCategoryShelves(categories);

  if (error && categories.length === 0 && !isLoading) {
    return (
      <View style={styles.blockingState}>
        <ErrorState message={error} onAction={() => void onRetry()} />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: spacing.lg + footerInset }}
      showsVerticalScrollIndicator={false}
      onScroll={onMarketplaceScroll}
      scrollEventThrottle={marketplaceScrollProps.scrollEventThrottle}
      data={shelves}
      keyExtractor={({ category }) => getCategoryRouteId(category) ?? String(category.slug)}
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={styles.heading}>
            <AppText variant="h1" accessibilityRole="header">
              Shop by Category
            </AppText>
            <AppText variant="body">Find something you'll love from small businesses in Nigeria.</AppText>
          </View>
          {error ? (
            <Pressable accessibilityRole="button" style={styles.refreshBanner} onPress={() => void onRetry()}>
              <AppText variant="bodySmall" color="error" style={styles.refreshBannerText}>
                {error}
              </AppText>
              <AppText variant="bodySmall" style={styles.refreshBannerAction}>
                Retry
              </AppText>
            </Pressable>
          ) : null}
          {categories.length > 0 ? (
            <CategoryCircles categories={categories} onCategoryPress={onCategoryPress} />
          ) : !isLoading ? (
            <AppText variant="body" color="textMuted" style={styles.emptyText}>
              No categories available right now.
            </AppText>
          ) : null}
          <View style={styles.line} />
        </View>
      }
      ListEmptyComponent={isLoading || isLoadingShelves ? <ProductGridSkeleton count={4} /> : null}
      renderItem={({ item }) => (
        <CategoryShelf
          category={item.category}
          products={item.products}
          onCategoryPress={onCategoryPress}
          onSubCategoryPress={onSubCategoryPress}
          onProductPress={onProductPress}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingTop: spacing.md,
  },
  heading: {
    paddingHorizontal: screenPaddingHorizontal,
    marginBottom: spacing.lg,
    gap: spacing.xs,
  },
  line: {
    height: 1,
    marginHorizontal: screenPaddingHorizontal,
    marginVertical: spacing.xl,
    backgroundColor: colors.border,
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  refreshBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginHorizontal: screenPaddingHorizontal,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
  },
  refreshBannerText: {
    flex: 1,
  },
  refreshBannerAction: {
    color: colors.textLink,
    fontWeight: '600',
  },
  blockingState: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: screenPaddingHorizontal,
    backgroundColor: colors.background,
  },
});
