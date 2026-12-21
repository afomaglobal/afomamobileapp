import { Image, StyleSheet, View } from 'react-native';

import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import { resolveCategoryImageUri } from '../../../categories/utils/categoryImage';
import { heroButtonColors, type HeroSlide } from '../utils/homeMediaSpecs';

function HeroPicture({ uri, slide, phone = false }: { uri?: string | null; slide: HeroSlide; phone?: boolean }) {
  const { button } = slide;
  const tone = heroButtonColors(button.color);
  return (
    <View style={[styles.picture, phone ? styles.phoneShape : styles.desktopShape]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <View style={styles.noImage}>
          <AppText variant="caption">No image yet</AppText>
        </View>
      )}
      {button.enabled ? (
        <View style={[styles.button, { backgroundColor: tone.background }]}>
          <AppText variant="caption" numberOfLines={1} style={[styles.buttonText, { color: tone.text }]}>
            {button.label.trim() || 'Button text'}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

/** Small copies of the website's banner for this slide: the picture, with the button if it is on. */
export function HeroSlidePreview({ slide }: { slide: HeroSlide }) {
  const image = resolveCategoryImageUri(slide.image || undefined);
  const phoneImage = resolveCategoryImageUri(slide.imageMobile || slide.image || undefined);
  return (
    <View style={styles.wrap}>
      <AppText variant="label">On phones</AppText>
      <HeroPicture uri={phoneImage} slide={slide} phone />
      {slide.image && !slide.imageMobile ? (
        <AppText variant="caption" color="textMuted">
          Using the desktop picture, cropped.
        </AppText>
      ) : null}
      <AppText variant="label" style={styles.desktopLabel}>
        On computers
      </AppText>
      <HeroPicture uri={image} slide={slide} />
      <AppText variant="caption" color="textMuted">
        Beside the featured products the picture can be cropped a little at the sides.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
  desktopLabel: {
    marginTop: spacing.sm,
  },
  picture: {
    width: '100%',
    borderRadius: radius.medium,
    overflow: 'hidden',
    backgroundColor: colors.surfaceSecondary,
  },
  phoneShape: {
    aspectRatio: 3 / 2,
  },
  desktopShape: {
    aspectRatio: 2,
  },
  noImage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    maxWidth: '80%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 999,
  },
  buttonText: {
    fontWeight: '600',
  },
});
