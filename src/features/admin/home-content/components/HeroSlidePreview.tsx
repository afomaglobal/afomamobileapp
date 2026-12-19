import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import { resolveCategoryImageUri } from '../../../categories/utils/categoryImage';
import { editingPanelHex, type HeroSlide } from '../utils/homeMediaSpecs';

function HeroButtons({ phone = false }: { phone?: boolean }) {
  return (
    <View style={styles.ctas}>
      <View style={styles.ctaPrimary}>
        <AppText variant="caption" color="primary" style={styles.ctaText}>
          Start shopping
        </AppText>
      </View>
      {phone ? null : (
        <View style={styles.ctaSecondary}>
          <AppText variant="caption" style={[styles.ctaText, styles.white]}>
            Sell on AFOMA
          </AppText>
        </View>
      )}
    </View>
  );
}

function HeroPicture({ uri, children }: { uri?: string | null; children?: ReactNode }) {
  return (
    <View style={styles.imageWrap}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <View style={styles.noImage}>
          <AppText variant="caption">No image yet</AppText>
        </View>
      )}
      {children}
    </View>
  );
}

/** Small copies of the website's hero for this slide: phones show only the picture and one button. */
export function HeroSlidePreview({ slide }: { slide: HeroSlide }) {
  const image = resolveCategoryImageUri(slide.image || undefined);
  const phoneImage = resolveCategoryImageUri(slide.imageMobile || slide.image || undefined);
  return (
    <View style={styles.wrap}>
      <AppText variant="label">On phones</AppText>
      <View style={styles.card}>
        <HeroPicture uri={phoneImage}>
          <View style={styles.onPicture}>
            <HeroButtons phone />
          </View>
        </HeroPicture>
      </View>
      <AppText variant="label" style={styles.desktopLabel}>
        On desktop
      </AppText>
      <View style={[styles.card, { backgroundColor: editingPanelHex(slide.panel) }]}>
        <HeroPicture uri={image} />
        <View style={styles.text}>
          <AppText variant="h3" style={[styles.title, !slide.title.trim() && styles.faded]}>
            {slide.title.trim() || 'Your title'}
          </AppText>
          {slide.body.trim() ? (
            <AppText variant="caption" style={styles.body} numberOfLines={3}>
              {slide.body}
            </AppText>
          ) : null}
          <HeroButtons />
        </View>
      </View>
      <AppText variant="caption" color="textMuted">
        The buttons are the same on every slide.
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
  onPicture: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
  },
  card: {
    borderRadius: radius.medium,
    overflow: 'hidden',
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 16 / 10,
    backgroundColor: colors.surfaceSecondary,
  },
  noImage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    padding: spacing.md,
    gap: spacing.xs,
  },
  title: {
    color: colors.surfaceWhite,
  },
  faded: {
    opacity: 0.5,
  },
  body: {
    color: 'rgba(255,255,255,0.9)',
  },
  ctas: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  ctaPrimary: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.medium,
    backgroundColor: colors.surfaceWhite,
  },
  ctaSecondary: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
  },
  ctaText: {
    fontWeight: '600',
  },
  white: {
    color: colors.surfaceWhite,
  },
});
