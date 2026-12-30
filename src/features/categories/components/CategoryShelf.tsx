import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { ProductCard } from '../../../components/ecommerce/ProductCard';
import { AppText } from '../../../components/ui/AppText';
import { colors, screenPaddingHorizontal, spacing } from '../../../design-system';
import { getCachedSubCategoriesByParent } from '../../../services/cache/categoryTreeCache';
import type { Category } from '../../../services/types/category';
import type { Product } from '../../../services/types/product';
import { getCategoryDisplayName, getCategoryRouteId } from '../utils/categoryNavigation';

export interface CategoryShelfProps {
  category: Category;
  products: Product[];
  onCategoryPress: (category: Category) => void;
  onSubCategoryPress: (category: Category, subCategory: Category) => void;
  onProductPress: (product: Product) => void;
}

/** One category: its name, its sub-categories and a few of its products or services, two in a row. */
export function CategoryShelf({
  category,
  products,
  onCategoryPress,
  onSubCategoryPress,
  onProductPress,
}: CategoryShelfProps) {
  const name = getCategoryDisplayName(category);
  const subCategories = getCachedSubCategoriesByParent(getCategoryRouteId(category) ?? '');
  const rows = [products.slice(0, 2), products.slice(2, 4)].filter((row) => row.length > 0);

  return (
    <View style={styles.shelf}>
      <View style={styles.top}>
        <AppText variant="h2" accessibilityRole="header" style={styles.title}>
          {name}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`See All: ${name}`}
          hitSlop={10}
          onPress={() => onCategoryPress(category)}
          style={({ pressed }) => [styles.seeAll, pressed && styles.pressed]}
        >
          <AppText variant="label" style={styles.link}>
            See All
          </AppText>
          <Ionicons name="arrow-forward" size={16} color={colors.primary} />
        </Pressable>
      </View>
      {subCategories.length > 0 ? (
        <View style={styles.subs}>
          {subCategories.map((sub) => (
            <Pressable
              key={getCategoryRouteId(sub)}
              accessibilityRole="button"
              accessibilityLabel={`Browse ${getCategoryDisplayName(sub)}`}
              hitSlop={4}
              onPress={() => onSubCategoryPress(category, sub)}
              style={({ pressed }) => [styles.sub, pressed && styles.pressed]}
            >
              <AppText variant="label" style={styles.link}>
                {getCategoryDisplayName(sub)}
              </AppText>
            </Pressable>
          ))}
        </View>
      ) : null}
      {rows.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((product) => (
            <View key={product._id} style={styles.card}>
              <ProductCard product={product} onPress={onProductPress} variant="elevated" layout="plain" showSeller />
            </View>
          ))}
          {row.length === 1 ? <View style={styles.card} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  shelf: {
    paddingHorizontal: screenPaddingHorizontal,
    paddingBottom: spacing.xl,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  title: {
    flex: 1,
    fontSize: 20,
    lineHeight: 26,
  },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  subs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.lg,
  },
  sub: {
    paddingVertical: spacing.xs,
  },
  link: {
    color: colors.primary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  card: {
    flex: 1,
  },
  pressed: {
    opacity: 0.85,
  },
});
