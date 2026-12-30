import { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { AppText } from '../../../components/ui/AppText';
import { ErrorState } from '../../../components/ecommerce';
import { colors, spacing } from '../../../design-system';
import type { ShoppingStackParamList } from '../../../app/navigation/types';
import { CategoryBrowseScreenLayout } from '../components/CategoryBrowseScreenLayout';
import { CategoryProductsWithHeader } from '../components/CategoryProductsWithHeader';
import type { CategoryChildChipOption } from '../components/CategoryChildChipBar';
import { useSubCategoryBrowserSections } from '../hooks/useSubCategoryBrowserSections';
import { getCategoryDisplayName, getCategoryRouteId } from '../utils/categoryNavigation';
import { navigateFromSubCategorySection } from '../utils/subCategoryNavigation';
import { isServiceVerticalCategoryId } from '../utils/serviceCategoryLookup';

type Props = NativeStackScreenProps<ShoppingStackParamList, 'SubCategories'>;

export function SubCategoriesScreen({ route, navigation }: Props) {
  const { categoryId, categoryName } = route.params;
  const { sections, isRefreshing, error, retry } = useSubCategoryBrowserSections(categoryId);
  const listingKind = isServiceVerticalCategoryId(categoryId) ? 'services' : 'products';

  const headerContent = useMemo(
    () => (
      <View style={styles.headerContent}>
        {error && sections.length === 0 && !isRefreshing ? (
          <View style={styles.inlineError}>
            <ErrorState message={error} onAction={() => void retry()} />
          </View>
        ) : null}

        {error && sections.length > 0 ? (
          <Pressable style={styles.refreshBanner} onPress={() => void retry()}>
            <AppText variant="bodySmall" color="error">
              {error}
            </AppText>
            <AppText variant="bodySmall" style={styles.refreshBannerAction}>
              Retry
            </AppText>
          </Pressable>
        ) : null}
      </View>
    ),
    [error, isRefreshing, retry, sections.length],
  );

  // "All" is this screen; the other tabs open their sub-category.
  const tabs = useMemo<CategoryChildChipOption[]>(() => {
    const subTabs = sections.flatMap(({ subCategory }) => {
      const id = getCategoryRouteId(subCategory);
      return id ? [{ id, label: getCategoryDisplayName(subCategory) }] : [];
    });
    return subTabs.length > 0 ? [{ id: 'all', label: 'All' }, ...subTabs] : [];
  }, [sections]);

  const handleTabPress = useCallback(
    (tabId: string) => {
      const section = sections.find(({ subCategory }) => getCategoryRouteId(subCategory) === tabId);
      if (section) {
        navigateFromSubCategorySection(navigation, {
          categoryId,
          categoryName,
          subCategory: section.subCategory,
        });
      }
    },
    [categoryId, categoryName, navigation, sections],
  );

  return (
    <CategoryBrowseScreenLayout navigation={navigation}>
      <CategoryProductsWithHeader
        navigation={navigation}
        filters={{ categoryId }}
        listingKind={listingKind}
        headerContent={headerContent}
        pageTitle={categoryName ?? 'Category'}
        tabs={tabs}
        activeTabId="all"
        onTabChange={handleTabPress}
        emptyMessage={
          listingKind === 'services'
            ? 'No services found in this category yet.'
            : 'No products found in this category yet.'
        }
      />
    </CategoryBrowseScreenLayout>
  );
}

const styles = StyleSheet.create({
  headerContent: {
    paddingTop: spacing.sm,
  },
  inlineError: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  refreshBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
  },
  refreshBannerAction: {
    color: colors.textLink,
    fontWeight: '600',
  },
});
