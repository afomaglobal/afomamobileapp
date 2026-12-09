import { Image, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import { useCategoryImage } from '../utils/categoryImage';
import { getCategoryBannerColor } from '../utils/categoryBannerTheme';

export const CATEGORY_BANNER_HEIGHT = 120;

export interface CategoryBannerCardProps {
  name: string;
  /** Category `image` from the API; without one the colour block is shown. */
  image?: string;
  colorIndex?: number;
  expanded?: boolean;
  onPress: () => void;
}

export function CategoryBannerCard({
  name,
  image,
  colorIndex = 0,
  expanded = false,
  onPress,
}: CategoryBannerCardProps) {
  const bannerColor = getCategoryBannerColor(colorIndex);
  const { source, isPlaceholder, onError } = useCategoryImage(image);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${name}`}
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={({ pressed }) => [styles.banner, pressed && styles.pressed]}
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
        <AppText variant="h2" style={styles.title} numberOfLines={2}>
          {name.toUpperCase()}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    height: CATEGORY_BANNER_HEIGHT,
    overflow: 'hidden',
    justifyContent: 'center',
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
    backgroundColor: 'rgba(23, 37, 84, 0.42)',
  },
  titleWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    zIndex: 1,
  },
  title: {
    color: colors.textInverse,
    fontWeight: '800',
    letterSpacing: 0.5,
    lineHeight: 28,
    textShadowColor: 'rgba(0, 0, 0, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  pressed: {
    opacity: 0.96,
  },
});
