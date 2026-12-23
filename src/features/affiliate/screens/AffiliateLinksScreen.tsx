import { useCallback, useState } from 'react';
import { Alert, Platform, RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { AppButton } from '../../../components/ui/AppButton';
import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { formatLocalMoney } from '../../../utils/currencyFormat';
import { useRequireAuth } from '../../auth/hooks/useRequireAuth';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { fetchAffiliateLinks, type AffiliateLinks, type AffiliateShop } from '../api/affiliateApi';
import { affiliateUrl } from '../utils/affiliateLink';

const dateOf = (value: string) =>
  new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
const earned = (shop: AffiliateShop, currency: string) =>
  shop.earned == null ? '—' : formatLocalMoney(shop.earned, currency);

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

/** The affiliate's own link, links to any product or shop, and the shops they brought (web: /affiliate/links). */
export function AffiliateLinksScreen() {
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAuth(authReturnTo.accountTab());
  const [data, setData] = useState<AffiliateLinks | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [address, setAddress] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await fetchAffiliateLinks());
      setError(null);
    } catch (problem) {
      setError(getErrorMessage(problem, 'Could not load your links. Please try again.'));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (isAuthorized) void load();
    }, [isAuthorized, load]),
  );

  const refresh = async () => {
    setIsRefreshing(true);
    await load();
    setIsRefreshing(false);
  };

  const code = data?.code;
  const { sale = 0, shop = 0 } = data?.rates ?? {};
  const pageLink = code ? affiliateUrl(address, code) : null;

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
          {pageLink ? <LinkCard title="Your link to this page" link={pageLink} /> : null}

          <AppText variant="label">Shops You Brought</AppText>
          {data.shops.length ? (
            data.shops.map((row) => (
              <View key={row._id} style={styles.card}>
                <AppText variant="label">{row.name}</AppText>
                <AppText variant="bodySmall" color="textSecondary">
                  Joined {dateOf(row.joinedAt)} · You earned {earned(row, data.currency)}
                </AppText>
              </View>
            ))
          ) : (
            <AppText variant="bodySmall" color="textSecondary">
              No shops yet. Send your seller link to someone who wants to sell on AFOMA.
            </AppText>
          )}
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
