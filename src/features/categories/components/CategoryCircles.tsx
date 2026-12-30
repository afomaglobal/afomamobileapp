import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, screenPaddingHorizontal, spacing } from '../../../design-system';
import type { Category } from '../../../services/types/category';
import { useCategoryImage } from '../utils/categoryImage';
import { getCategoryDisplayName, getCategoryRouteId } from '../utils/categoryNavigation';

const CIRCLE = 76;

function CategoryCircle({ category, onPress }: { category: Category; onPress: () => void }) {
  const { source, isPlaceholder, onError } = useCategoryImage(category.pictures ?? category.image);
  const label = getCategoryDisplayName(category);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Browse ${label}`}
      onPress={onPress}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
    >
      <View style={styles.circle}>
        <Image
          source={source}
          style={isPlaceholder ? styles.placeholder : styles.image}
          resizeMode={isPlaceholder ? 'contain' : 'cover'}
          onError={onError}
        />
      </View>
      <AppText variant="bodySmall" style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

export interface CategoryCirclesProps {
  categories: Category[];
  onCategoryPress: (category: Category) => void;
}

/** Every category as a small round picture with its name, in one row that slides sideways. */
export function CategoryCircles({ categories, onCategoryPress }: CategoryCirclesProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {categories.map((category) => (
        <CategoryCircle
          key={getCategoryRouteId(category)}
          category={category}
          onPress={() => onCategoryPress(category)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: screenPaddingHorizontal,
    gap: spacing.md,
  },
  item: {
    width: 92,
    alignItems: 'center',
  },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    width: '60%',
    height: '60%',
  },
  label: {
    marginTop: spacing.sm,
    textAlign: 'center',
    fontWeight: '500',
    color: colors.textPrimary,
  },
  pressed: {
    opacity: 0.85,
  },
});
