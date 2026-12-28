import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import {
  colors,
  radius,
  screenPaddingHorizontal,
  sectionGap,
  shadows,
  spacing,
} from '../../../design-system';
import { heroButtonColors } from '../../admin/home-content/utils/homeMediaSpecs';
import type { HomeHeroSlide } from '../utils/homeMedia';

export interface HomePromoCarouselProps {
  /** Null while loading: the space is kept, so nothing jumps when the pictures arrive. */
  slides: HomeHeroSlide[] | null;
  onLinkPress: (href: string) => void;
}

/** From this width the wide pictures are used, as on the website. */
export const WIDE_SCREEN = 768;
const WIDE_MAX_HEIGHT = 420;
const AUTOPLAY_INTERVAL_MS = 7000;
const NO_SLIDES: HomeHeroSlide[] = [];

function SlidePicture({ slide, wide }: { slide: HomeHeroSlide; wide: boolean }) {
  const [phoneFailed, setPhoneFailed] = useState(false);
  const phonePicture = wide || phoneFailed ? undefined : slide.imageMobile;

  return (
    <Image
      source={{ uri: phonePicture ?? slide.image }}
      style={styles.image}
      resizeMode="cover"
      accessible={Boolean(slide.imageAlt)}
      accessibilityRole="image"
      accessibilityLabel={slide.imageAlt}
      onError={() => {
        if (phonePicture) setPhoneFailed(true);
      }}
    />
  );
}

function SlideButton({
  button,
  onLinkPress,
}: {
  button: NonNullable<HomeHeroSlide['button']>;
  onLinkPress: (href: string) => void;
}) {
  const { background, text } = heroButtonColors(button.color);

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={button.label}
      onPress={() => onLinkPress(button.href)}
      style={({ pressed }) => [styles.button, { backgroundColor: background }, pressed && styles.pressed]}
    >
      <AppText variant="button" numberOfLines={1} style={{ color: text }}>
        {button.label}
      </AppText>
    </Pressable>
  );
}

/** Home banner: the admin's picture slides, each with an optional button (website: HomeHero.jsx). */
export function HomePromoCarousel({ slides, onLinkPress }: HomePromoCarouselProps) {
  const scrollRef = useRef<ScrollView>(null);
  const activeIndexRef = useRef(0);
  const autoplayRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { width: screenWidth } = useWindowDimensions();
  const slideWidth = screenWidth - screenPaddingHorizontal * 2;
  const [activeIndex, setActiveIndex] = useState(0);
  const visibleSlides = slides ?? NO_SLIDES;
  const wide = screenWidth >= WIDE_SCREEN;
  const slideHeight = wide ? Math.min(slideWidth / 2, WIDE_MAX_HEIGHT) : slideWidth / 1.5;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => subscription.remove();
  }, []);

  const stopAutoplay = useCallback(() => {
    if (autoplayRef.current) {
      clearInterval(autoplayRef.current);
      autoplayRef.current = null;
    }
  }, []);

  const scrollToSlide = useCallback(
    (index: number, animated = true) => {
      if (visibleSlides.length === 0) {
        return;
      }

      const clampedIndex = Math.min(Math.max(index, 0), visibleSlides.length - 1);
      activeIndexRef.current = clampedIndex;
      setActiveIndex(clampedIndex);
      scrollRef.current?.scrollTo({ x: clampedIndex * slideWidth, animated });
    },
    [slideWidth, visibleSlides.length],
  );

  const startAutoplay = useCallback(() => {
    stopAutoplay();

    if (visibleSlides.length <= 1 || reduceMotion) {
      return;
    }

    autoplayRef.current = setInterval(() => {
      const nextIndex = (activeIndexRef.current + 1) % visibleSlides.length;
      scrollToSlide(nextIndex);
    }, AUTOPLAY_INTERVAL_MS);
  }, [reduceMotion, scrollToSlide, stopAutoplay, visibleSlides.length]);

  useEffect(() => {
    activeIndexRef.current = 0;
    setActiveIndex(0);
    scrollRef.current?.scrollTo({ x: 0, animated: false });
    startAutoplay();

    return stopAutoplay;
  }, [visibleSlides, startAutoplay, stopAutoplay]);

  if (visibleSlides.length === 0) {
    return slides ? null : (
      <View style={styles.wrapper}>
        <View style={[styles.banner, { width: slideWidth, height: slideHeight }]} />
      </View>
    );
  }

  const handleMomentumScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / slideWidth);
    activeIndexRef.current = nextIndex;
    setActiveIndex(nextIndex);
    startAutoplay();
  };

  const handleManualInteraction = () => {
    stopAutoplay();
  };

  return (
    <View style={styles.wrapper}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={visibleSlides.length > 1}
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        decelerationRate="fast"
        onScrollBeginDrag={handleManualInteraction}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        style={[styles.carousel, { width: slideWidth }]}
        contentContainerStyle={styles.carouselContent}
      >
        {visibleSlides.map((slide) => (
          <View key={slide.id} style={[styles.banner, { width: slideWidth, height: slideHeight }]}>
            <SlidePicture slide={slide} wide={wide} />
            {slide.button ? <SlideButton button={slide.button} onLinkPress={onLinkPress} /> : null}
          </View>
        ))}
      </ScrollView>

      {visibleSlides.length > 1 ? (
        <View style={styles.dots}>
          {visibleSlides.map((slide, index) => (
            <Pressable
              key={slide.id}
              accessibilityRole="button"
              accessibilityLabel={`Show promotion ${index + 1}`}
              onPress={() => {
                scrollToSlide(index);
                startAutoplay();
              }}
              style={[styles.dot, index === activeIndex && styles.dotActive]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: screenPaddingHorizontal,
    marginTop: spacing.lg,
    marginBottom: sectionGap - spacing.md,
    gap: spacing.md,
  },
  carousel: {
    overflow: 'visible',
  },
  carouselContent: {
    alignItems: 'stretch',
  },
  banner: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  button: {
    position: 'absolute',
    left: spacing.md,
    bottom: spacing.md,
    maxWidth: '90%',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    ...shadows.card,
  },
  pressed: {
    opacity: 0.94,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
  },
  dotActive: {
    width: 18,
    backgroundColor: colors.primary,
  },
});
