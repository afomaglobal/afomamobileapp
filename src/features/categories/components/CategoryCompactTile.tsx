import { Image, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { useCategoryImage } from '../utils/categoryImage';

export interface CategoryCompactTileProps {
  label: string;
  /** Category `image` from the API, or its `pictures` in the order to try them. */
  image?: string | readonly string[];
  width: number;
  onPress: () => void;
}

/** A category as a square photo with its name below, the same as on the website. */
export function CategoryCompactTile({ label, image, width, onPress }: CategoryCompactTileProps) {
  const { source, isPlaceholder, onError } = useCategoryImage(image);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Browse ${label}`}
      onPress={onPress}
      style={({ pressed }) => [{ width }, pressed && styles.pressed]}
    >
      <View style={[styles.photo, { width, height: width }]}>
        <Image
          source={source}
          style={isPlaceholder ? styles.placeholder : styles.image}
          resizeMode={isPlaceholder ? 'contain' : 'cover'}
          onError={onError}
        />
      </View>
      <AppText variant="bodyMedium" style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  photo: {
    borderRadius: radius.medium,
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
    fontWeight: '600',
    color: colors.textPrimary,
  },
  pressed: {
    opacity: 0.85,
  },
});
