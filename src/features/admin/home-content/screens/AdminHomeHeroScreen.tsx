import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { ImageUploadSourceSheet } from '../../../../components/ui/ImageUploadSourceSheet';
import { colors, radius, spacing } from '../../../../design-system';
import { useImageUploadSourceSheet } from '../../../../hooks/useImageUploadSourceSheet';
import { getErrorMessage } from '../../../../services/api/errors';
import { useAuth } from '../../../auth/hooks/useAuth';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { resolveAuthUserId } from '../../../auth/utils/resolveAuthUserId';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { AdminSettingsDetailHero } from '../../settings/components/AdminSettingsDetailHero';
import { loadHomeSetting, saveHomeSetting, type HomeSettingRecord } from '../api/adminHomeContentApi';
import { HeroPanelPicker } from '../components/HeroPanelPicker';
import { HeroSlidePreview } from '../components/HeroSlidePreview';
import { HomeImageField } from '../components/HomeImageField';
import { HomeSaveBar } from '../components/HomeSaveBar';
import { HomeTextField } from '../components/HomeTextField';
import {
  BUILT_IN_HERO_SLIDES,
  HOME_TEXT_LIMITS,
  MAX_HERO_SLIDES,
  heroSlideProblems,
  newHeroSlideId,
  normalizeHeroSlides,
  type HeroSlide,
} from '../utils/homeMediaSpecs';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminHomeHero'>;

const SETTING_TYPE = 'home-hero';
const RETURN_TO = authReturnTo.adminHomeHero();

function SlideAction({
  icon,
  label,
  onPress,
  disabled,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, disabled && styles.disabled, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={18} color={danger ? colors.error : colors.textSecondary} />
    </Pressable>
  );
}

/** Homepage hero carousel editor: same slides, rules and saved format as the website admin. */
export function AdminHomeHeroScreen(_props: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAdmin(RETURN_TO);
  const { user } = useAuth();
  const createdBy = resolveAuthUserId(user);
  const imageSheet = useImageUploadSourceSheet();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [record, setRecord] = useState<HomeSettingRecord | null>(null);
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [savedJson, setSavedJson] = useState('[]');
  const [showErrors, setShowErrors] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { record: row, content } = await loadHomeSetting(SETTING_TYPE);
      const initial = row ? normalizeHeroSlides(content) : BUILT_IN_HERO_SLIDES;
      setRecord(row);
      setSlides(initial);
      setSavedJson(JSON.stringify(initial));
      setShowErrors(false);
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Could not load the carousel.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthorized) void load();
  }, [isAuthorized, load]);

  const dirty = JSON.stringify(slides) !== savedJson;
  const liveCount = slides.filter((s) => s.enabled).length;
  const problemCount = useMemo(() => slides.filter((s) => heroSlideProblems(s).length).length, [slides]);

  const update = (id: string, patch: Partial<HeroSlide>) =>
    setSlides((list) => list.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  const move = (index: number, dir: -1 | 1) =>
    setSlides((list) => {
      const next = [...list];
      const [item] = next.splice(index, 1);
      next.splice(index + dir, 0, item);
      return next;
    });

  const addSlide = () =>
    setSlides((list) => [
      ...list,
      { id: newHeroSlideId(), title: '', body: '', image: '', imageMobile: '', imageAlt: '', panel: 'blue', enabled: true },
    ]);

  const confirmDelete = (slide: HeroSlide) =>
    Alert.alert(
      'Delete slide',
      `Delete "${slide.title.trim() || 'Untitled slide'}"? It leaves the homepage when you save. To keep it for later, hide it instead.`,
      [
        { text: 'Keep slide', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => setSlides((l) => l.filter((s) => s.id !== slide.id)) },
      ],
    );

  const onSave = async () => {
    if (problemCount) {
      setShowErrors(true);
      Alert.alert(
        'Check the slides',
        slides.some((s) => heroSlideProblems(s).includes('panel'))
          ? 'A text background is too light for the white text. Pick a darker colour.'
          : 'Fill in the highlighted fields, or hide those slides.',
      );
      return;
    }
    if (!createdBy) {
      Alert.alert('Please sign in again', 'Your session has ended.');
      return;
    }
    setSaving(true);
    try {
      const cleaned = slides.map((s) => ({
        ...s,
        title: s.title.trim(),
        body: s.body.trim(),
        imageAlt: s.imageAlt.trim(),
      }));
      const saved = await saveHomeSetting(SETTING_TYPE, record, { slides: cleaned }, createdBy);
      if (saved?._id) setRecord(saved);
      setSlides(cleaned);
      setSavedJson(JSON.stringify(cleaned));
      setShowErrors(false);
      Alert.alert('Saved', 'Hero carousel saved. The homepage updates within a minute.');
    } catch (err) {
      Alert.alert('Could not save', getErrorMessage(err, 'Could not save. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const onDiscard = () => {
    setSlides(JSON.parse(savedJson) as HeroSlide[]);
    setShowErrors(false);
  };

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  return (
    <>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        keyboardShouldPersistTaps="handled"
      >
        <AdminSettingsDetailHero
          title="Hero carousel"
          subtitle="The large slides at the top of the homepage. Up to 5 slides. The text sits on a coloured panel beside the image, so keep words out of the picture."
          icon="images-outline"
          statusLabel={loading ? undefined : `${liveCount} of ${slides.length} live`}
        />

        {loadError ? (
          <ErrorState message={loadError} onAction={() => void load()} style={styles.error} />
        ) : loading ? (
          <AppText variant="bodyMedium" color="textSecondary">
            Loading the carousel…
          </AppText>
        ) : (
          <>
            {!record ? (
              <View style={styles.info}>
                <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
                <AppText variant="bodySmall" color="textPrimary" style={styles.flex}>
                  These are the slides on the homepage now. Edit them and save to take over the carousel.
                </AppText>
              </View>
            ) : null}

            {slides.length === 0 ? (
              <View style={styles.empty}>
                <AppText variant="bodyMedium">No slides</AppText>
                <AppText variant="bodySmall" color="textSecondary">
                  The homepage will show its built-in slides until you add one.
                </AppText>
              </View>
            ) : null}

            {slides.map((slide, index) => {
              const problems = showErrors ? heroSlideProblems(slide) : [];
              return (
                <View key={slide.id} style={[styles.slide, problems.length > 0 && styles.slideInvalid]}>
                  <View style={styles.slideHeader}>
                    <View style={styles.number}>
                      <AppText variant="caption" color="textInverse">
                        {index + 1}
                      </AppText>
                    </View>
                    <AppText variant="label" numberOfLines={1} style={styles.flex}>
                      {slide.title.trim() || 'Untitled slide'}
                    </AppText>
                    <View style={[styles.badge, slide.enabled ? styles.badgeLive : styles.badgeHidden]}>
                      <AppText variant="caption" color={slide.enabled ? 'success' : 'textSecondary'}>
                        {slide.enabled ? 'Live' : 'Hidden'}
                      </AppText>
                    </View>
                  </View>
                  <View style={styles.actions}>
                    <SlideAction icon="arrow-up" label="Move up" onPress={() => move(index, -1)} disabled={index === 0 || saving} />
                    <SlideAction
                      icon="arrow-down"
                      label="Move down"
                      onPress={() => move(index, 1)}
                      disabled={index === slides.length - 1 || saving}
                    />
                    <SlideAction
                      icon={slide.enabled ? 'eye-outline' : 'eye-off-outline'}
                      label={slide.enabled ? 'Hide slide' : 'Show slide'}
                      onPress={() => update(slide.id, { enabled: !slide.enabled })}
                      disabled={saving}
                    />
                    <SlideAction icon="trash-outline" label="Delete slide" danger onPress={() => confirmDelete(slide)} disabled={saving} />
                  </View>

                  <View style={[styles.slideBody, !slide.enabled && styles.hiddenBody]}>
                    <HomeImageField
                      kind="hero"
                      label="Desktop picture"
                      value={slide.image}
                      invalid={problems.includes('image')}
                      onChange={(url) => update(slide.id, { image: url })}
                      imageSheet={imageSheet}
                      disabled={saving}
                    />
                    <View style={styles.mobilePicture}>
                      <HomeImageField
                        kind="hero-mobile"
                        label="Mobile picture"
                        optional
                        value={slide.imageMobile}
                        onChange={(url) => update(slide.id, { imageMobile: url })}
                        imageSheet={imageSheet}
                        disabled={saving}
                      />
                      <AppText variant="caption" color="textMuted">
                        Shown on phones, with the Start shopping button on it. Keep faces and products away from the bottom
                        left, where the button sits. Without one, phones show the desktop picture.
                      </AppText>
                    </View>
                    <HomeTextField
                      label="Title"
                      value={slide.title}
                      max={HOME_TEXT_LIMITS.title}
                      placeholder="e.g. Find something special"
                      invalid={problems.includes('title')}
                      hint={problems.includes('title') ? 'Add a title.' : null}
                      onChange={(v) => update(slide.id, { title: v })}
                      disabled={saving}
                    />
                    <HomeTextField
                      label="Text"
                      multiline
                      value={slide.body}
                      max={HOME_TEXT_LIMITS.body}
                      placeholder="One or two short sentences."
                      onChange={(v) => update(slide.id, { body: v })}
                      disabled={saving}
                    />
                    <HomeTextField
                      label="Image description"
                      value={slide.imageAlt}
                      max={HOME_TEXT_LIMITS.alt}
                      placeholder="What the picture shows, for screen readers"
                      invalid={problems.includes('imageAlt')}
                      hint={
                        problems.includes('imageAlt')
                          ? 'Describe the image.'
                          : "Read aloud to people who can't see the image."
                      }
                      onChange={(v) => update(slide.id, { imageAlt: v })}
                      disabled={saving}
                    />
                    <HeroPanelPicker
                      value={slide.panel}
                      onChange={(panel) => update(slide.id, { panel })}
                      disabled={saving}
                    />
                    <HeroSlidePreview slide={slide} />
                  </View>
                </View>
              );
            })}

            {slides.length < MAX_HERO_SLIDES ? (
              <AppButton
                label={slides.length ? `Add slide (${slides.length} of ${MAX_HERO_SLIDES})` : 'Add slide'}
                variant="outline"
                onPress={addSlide}
                disabled={saving}
              />
            ) : null}

            <HomeSaveBar
              status={`${liveCount} of ${slides.length} ${slides.length === 1 ? 'slide' : 'slides'} live`}
              dirty={dirty}
              saving={saving}
              onDiscard={onDiscard}
              onSave={() => void onSave()}
            />
          </>
        )}
      </ScrollView>
      <ImageUploadSourceSheet {...imageSheet.sheetProps} />
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  flex: {
    flex: 1,
  },
  error: {
    marginHorizontal: 0,
    alignSelf: 'stretch',
  },
  info: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.medium,
    backgroundColor: colors.primarySoft,
  },
  empty: {
    gap: spacing.xs,
    padding: spacing.lg,
    alignItems: 'center',
    borderRadius: radius.large,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  slide: {
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  slideInvalid: {
    borderColor: colors.error,
  },
  slideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  number: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.textPrimary,
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeLive: {
    backgroundColor: colors.successBg,
  },
  badgeHidden: {
    backgroundColor: colors.surfaceGrey,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  action: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.medium,
  },
  disabled: {
    opacity: 0.3,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  slideBody: {
    gap: spacing.lg,
    padding: spacing.md,
  },
  mobilePicture: {
    gap: spacing.xs,
  },
  hiddenBody: {
    opacity: 0.6,
  },
});
