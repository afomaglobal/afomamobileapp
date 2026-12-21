import { Image, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, shadows, spacing } from '../../../design-system';
import { useCategoryImage } from '../../categories/utils/categoryImage';
import { getCategoryBannerColor } from '../../categories/utils/categoryBannerTheme';

export interface ShopCategoryGridCardProps {
  name: string;
  /** Category `image` from the API; without one the colour block is shown. */
  image?: string;
  colorIndex?: number;
  selected?: boolean;
  onPress: () => void;
}

export function ShopCategoryGridCard({
  name,
  image,
  colorIndex = 0,
  selected = false,
  onPress,
}: ShopCategoryGridCardProps) {
  const bannerColor = getCategoryBannerColor(colorIndex);
  const { source, isPlaceholder, onError } = useCategoryImage(image);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Browse ${name}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        selected && styles.cardSelected,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.colorFallback, { backgroundColor: bannerColor }]} />

      {isPlaceholder ? null : (
        <Image
          source={source}
          style={styles.backgroundImage}
          resizeMode="cover"
          onError={onError}
        />
      )}

      <View style={styles.scrim} pointerEvents="none" />

      <View style={styles.titleWrap} pointerEvents="none">
        <AppText variant="bodyMedium" style={styles.title} numberOfLines={2}>
          {name}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minHeight: 112,
    borderRadius: radius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    ...shadows.card,
  },
  cardSelected: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  pressed: {
    opacity: 0.94,
  },
  colorFallback: {
    ...StyleSheet.absoluteFillObject,
  },
  backgroundImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(23, 37, 84, 0.48)',
  },
  titleWrap: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    zIndex: 1,
  },
  title: {
    color: colors.textInverse,
    fontWeight: '700',
    lineHeight: 20,
    textShadowColor: 'rgba(0, 0, 0, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
