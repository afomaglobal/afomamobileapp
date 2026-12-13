import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorState } from '../../../../components/ecommerce/ErrorState';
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
import { HomeImageField } from '../components/HomeImageField';
import { HomeSaveBar } from '../components/HomeSaveBar';
import { HomeTextField } from '../components/HomeTextField';
import {
  EMPTY_PROMO_BANNER,
  HOME_TEXT_LIMITS,
  isValidBannerHref,
  normalizePromoBanner,
  promoBannerProblems,
  type PromoBanner,
} from '../utils/homeMediaSpecs';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminHomeBanner'>;

const SETTING_TYPE = 'home-banner';
const RETURN_TO = authReturnTo.adminHomeBanner();

/** Homepage promo banner editor: same fields, rules and saved format as the website admin. */
export function AdminHomeBannerScreen(_props: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAdmin(RETURN_TO);
  const { user } = useAuth();
  const createdBy = resolveAuthUserId(user);
  const imageSheet = useImageUploadSourceSheet();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [record, setRecord] = useState<HomeSettingRecord | null>(null);
  const [banner, setBanner] = useState<PromoBanner>(EMPTY_PROMO_BANNER);
  const [savedJson, setSavedJson] = useState(JSON.stringify(EMPTY_PROMO_BANNER));
  const [showErrors, setShowErrors] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { record: row, content } = await loadHomeSetting(SETTING_TYPE);
      const initial = normalizePromoBanner(content);
      setRecord(row);
      setBanner(initial);
      setSavedJson(JSON.stringify(initial));
      setShowErrors(false);
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Could not load the banner.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthorized) void load();
  }, [isAuthorized, load]);

  const set = (patch: Partial<PromoBanner>) => setBanner((b) => ({ ...b, ...patch }));
  const dirty = JSON.stringify(banner) !== savedJson;
  const problems = showErrors ? promoBannerProblems(banner) : [];
  const hrefInvalid = !isValidBannerHref(banner.href);

  const onSave = async () => {
    if (promoBannerProblems(banner).length) {
      setShowErrors(true);
      Alert.alert('Check the banner', 'Fix the highlighted fields first.');
      return;
    }
    if (!createdBy) {
      Alert.alert('Please sign in again', 'Your session has ended.');
      return;
    }
    setSaving(true);
    try {
      const content: PromoBanner = { ...banner, alt: banner.alt.trim(), href: banner.href.trim() };
      const saved = await saveHomeSetting(SETTING_TYPE, record, content, createdBy);
      if (saved?._id) setRecord(saved);
      setBanner(content);
      setSavedJson(JSON.stringify(content));
      setShowErrors(false);
      Alert.alert('Saved', 'Banner saved. The homepage updates within a minute.');
    } catch (err) {
      Alert.alert('Could not save', getErrorMessage(err, 'Could not save. Please try again.'));
    } finally {
      setSaving(false);
    }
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
          title="Promo banner"
          subtitle="A wide image strip on the homepage, between AFOMA Team Picks and Shop Spotlight. Use it for a sale, an event or a campaign."
          icon="megaphone-outline"
          statusLabel={loading ? undefined : banner.enabled ? 'Banner on' : 'Banner off'}
        />

        {loadError ? (
          <ErrorState message={loadError} onAction={() => void load()} style={styles.error} />
        ) : loading ? (
          <AppText variant="bodyMedium" color="textSecondary">
            Loading the banner…
          </AppText>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.switchRow}>
                <View style={styles.flex}>
                  <AppText variant="label">Show banner on the homepage</AppText>
                  <AppText variant="caption" color="textSecondary">
                    {banner.enabled ? 'Visitors see it after you save.' : 'Hidden. Your images are kept for later.'}
                  </AppText>
                </View>
                <Switch
                  value={banner.enabled}
                  onValueChange={(v) => set({ enabled: v })}
                  disabled={saving}
                  trackColor={{ true: colors.primary, false: colors.disabledBg }}
                  accessibilityLabel="Show banner on the homepage"
                />
              </View>

              <View style={styles.body}>
                <HomeImageField
                  kind="banner-desktop"
                  label="Desktop and tablet image"
                  value={banner.imageDesktop}
                  invalid={problems.includes('imageDesktop')}
                  onChange={(url) => set({ imageDesktop: url })}
                  imageSheet={imageSheet}
                  disabled={saving}
                />
                <HomeImageField
                  kind="banner-mobile"
                  label="Phone image"
                  optional
                  value={banner.imageMobile}
                  onChange={(url) => set({ imageMobile: url })}
                  imageSheet={imageSheet}
                  disabled={saving}
                />
                <View style={styles.note}>
                  <AppText variant="bodySmall" color="textPrimary">
                    Phones are narrow, so a wide banner gets small. If your banner has words on it, add a taller
                    phone version. Without one, phones show the desktop image.
                  </AppText>
                </View>
                <HomeTextField
                  label="Link (optional)"
                  value={banner.href}
                  max={HOME_TEXT_LIMITS.href}
                  placeholder="/category/fashion-accessories or https://…"
                  autoCapitalize="none"
                  invalid={hrefInvalid}
                  hint={
                    hrefInvalid
                      ? 'Use a page on this site starting with /, or a full https:// address.'
                      : 'Where the banner goes when tapped. Leave empty for no link.'
                  }
                  onChange={(v) => set({ href: v })}
                  disabled={saving}
                />
                <HomeTextField
                  label="Image description"
                  value={banner.alt}
                  max={HOME_TEXT_LIMITS.alt}
                  placeholder="e.g. December sale: 20% off handmade gifts"
                  invalid={problems.includes('alt')}
                  hint={
                    problems.includes('alt')
                      ? 'Describe the banner, including any words on it.'
                      : 'Include any words on the banner, for screen readers.'
                  }
                  onChange={(v) => set({ alt: v })}
                  disabled={saving}
                />
              </View>
            </View>

            <HomeSaveBar
              status={banner.enabled ? 'Banner on' : 'Banner off'}
              dirty={dirty}
              saving={saving}
              onDiscard={() => {
                setBanner(JSON.parse(savedJson) as PromoBanner);
                setShowErrors(false);
              }}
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
  card: {
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
  },
  body: {
    gap: spacing.lg,
    padding: spacing.md,
  },
  note: {
    padding: spacing.md,
    borderRadius: radius.medium,
    backgroundColor: colors.primarySoft,
  },
});
