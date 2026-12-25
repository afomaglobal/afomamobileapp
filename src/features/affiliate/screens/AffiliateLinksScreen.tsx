import { useEffect, useState } from 'react';
import { Alert, Platform, RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { AppButton } from '../../../components/ui/AppButton';
import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { fetchShortLink } from '../api/affiliateApi';
import { useMyAffiliate } from '../hooks/useMyAffiliate';
import { affiliateUrl } from '../utils/affiliateLink';

async function copyLink(link: string) {
  await Clipboard.setStringAsync(link);
  Alert.alert('Link copied', link);
}

function LinkCard({ title, note, link }: { title: string; note?: string; link: string }) {
  return (
    <View style={styles.card}>
      <AppText variant="label">{title}</AppText>
      {note ? (
        <AppText variant="bodySmall" color="textSecondary">
          {note}
        </AppText>
      ) : null}
      <AppText variant="bodySmall" selectable style={styles.link}>
        {link}
      </AppText>
      <View style={styles.actions}>
        <AppButton
          label="Share Link"
          accessibilityLabel={`Share Link: ${title}`}
          // iOS shares `url` as a link; Android only takes text.
          onPress={() => void Share.share(Platform.OS === 'ios' ? { url: link } : { message: link })}
          style={styles.action}
        />
        <AppButton
          label="Copy Link"
          accessibilityLabel={`Copy Link: ${title}`}
          variant="outline"
          onPress={() => void copyLink(link)}
          style={styles.action}
        />
      </View>
    </View>
  );
}

/** Short link to a product or shop, asked when the typing stops. Until then, or without one, the long link works. */
function useShortLink(pageLink: string | null) {
  const [answer, setAnswer] = useState<{ pageLink: string; link: string; clicks: number } | null>(null);
  useEffect(() => {
    if (!pageLink) return undefined;
    let current = true;
    const timer = setTimeout(() => {
      fetchShortLink(pageLink)
        .then((short) => current && short && setAnswer({ pageLink, ...short }))
        .catch(() => undefined);
    }, 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [pageLink]);
  return answer?.pageLink === pageLink ? answer : null;
}

/** The affiliate's own link, and links to any product or shop (web: /affiliate/links). */
export function AffiliateLinksScreen() {
  const insets = useSafeAreaInsets();
  const { data, error, isRefreshing, load, refresh } = useMyAffiliate('Could not load your links. Please try again.');
  const [address, setAddress] = useState('');

  const code = data?.code;
  const { sale = 0, shop = 0 } = data?.rates ?? {};
  const pageLink = code ? affiliateUrl(address, code) : null;
  const short = useShortLink(pageLink);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />}
    >
      <AppText variant="bodyMedium" color="textSecondary">
        Share your link with everyone. We remember it for 30 days after someone opens it.
      </AppText>

      {error && !data ? <ErrorState message={error} onAction={() => void load()} style={styles.error} /> : null}

      {data && code ? (
        <>
          <AppText variant="bodyMedium">
            Your code: <AppText variant="label">{code}</AppText>
          </AppText>
          <LinkCard
            title="Link for shoppers"
            note={sale > 0 ? `You earn up to ${sale}% of the item price when they buy.` : 'You earn when they buy.'}
            link={affiliateUrl('/', code) ?? ''}
          />
          <LinkCard
            title="Link for new sellers"
            note={
              shop > 0
                ? `You earn ${shop}% of every subscription fee they pay, for as long as they pay. Each share can be paid out after 30 days.`
                : 'Shops that join with this link are saved as yours.'
            }
            link={affiliateUrl('/register-as-a-seller', code) ?? ''}
          />
          <AppInput
            label="Link to a product or shop"
            value={address}
            onChangeText={setAddress}
            placeholder="Paste an AFOMA address"
            error={address.trim() && !pageLink ? "This isn't an AFOMA address." : undefined}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {pageLink ? (
            <LinkCard
              title="Your link to this page"
              note={short?.clicks ? `Opened ${short.clicks} ${short.clicks === 1 ? 'time' : 'times'}.` : undefined}
              link={short?.link ?? pageLink}
            />
          ) : null}
        </>
      ) : null}
    </ScrollView>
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
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.medium,
    backgroundColor: colors.primarySoft,
  },
  link: {
    color: colors.textPrimary,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  action: {
    flexGrow: 1,
  },
  error: {
    marginHorizontal: 0,
    alignSelf: 'stretch',
  },
});
