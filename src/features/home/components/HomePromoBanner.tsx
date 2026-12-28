import { useState } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors, radius, screenPaddingHorizontal, sectionGap } from '../../../design-system';
import type { HomeBanner } from '../utils/homeMedia';
import { WIDE_SCREEN } from './HomePromoCarousel';

interface HomePromoBannerProps {
  banner: HomeBanner;
  onLinkPress: (href: string) => void;
}

/** The admin's promo strip (website: components/home/HomePromoBanner.jsx). Hidden if its picture won't load. */
export function HomePromoBanner({ banner, onLinkPress }: HomePromoBannerProps) {
  const { width } = useWindowDimensions();
  const [failedUri, setFailedUri] = useState<string>();
  const { href, alt } = banner;
  const phonePicture = width < WIDE_SCREEN ? banner.imageMobile : undefined;
  const uri = phonePicture ?? banner.imageDesktop;

  if (failedUri === uri) {
    return null;
  }

  const picture = (
    <Image
      source={{ uri }}
      style={[styles.image, { aspectRatio: phonePicture ? 16 / 10 : 4 }]}
      resizeMode="cover"
      onError={() => setFailedUri(uri)}
    />
  );

  return href ? (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={alt || 'Promotion'}
      onPress={() => onLinkPress(href)}
      style={({ pressed }) => [styles.frame, pressed && styles.pressed]}
    >
      {picture}
    </Pressable>
  ) : (
    <View accessible accessibilityRole="image" accessibilityLabel={alt || 'Promotion'} style={styles.frame}>
      {picture}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    marginHorizontal: screenPaddingHorizontal,
    marginBottom: sectionGap,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  image: {
    width: '100%',
  },
  pressed: {
    opacity: 0.94,
  },
});
