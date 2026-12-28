import { Image, StyleSheet, View } from 'react-native';

import { colors } from '../../../design-system';
import { useCategoryImage } from '../utils/categoryImage';

export interface BrowseCategoryCardImageProps {
  /** Category `image` from the API, or its `pictures` in the order to try them. */
  image?: string | readonly string[];
  size?: number;
}

export function BrowseCategoryCardImage({ image, size = 88 }: BrowseCategoryCardImageProps) {
  const { source, isPlaceholder, onError } = useCategoryImage(image);

  return (
    <View style={[styles.imageWrap, { width: size, height: size, borderRadius: Math.round(size * 0.22) }]}>
      <Image
        source={source}
        style={[styles.image, isPlaceholder && styles.placeholder]}
        resizeMode={isPlaceholder ? 'contain' : 'cover'}
        onError={onError}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  imageWrap: {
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
    width: '70%',
    height: '70%',
  },
});
