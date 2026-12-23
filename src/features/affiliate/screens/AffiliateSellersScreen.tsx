import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ShoppingStackParamList } from '../../../app/navigation/types';
import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { formatLocalMoney } from '../../../utils/currencyFormat';
import type { AffiliateShop } from '../api/affiliateApi';
import { useMyAffiliate } from '../hooks/useMyAffiliate';

const dateOf = (value: string) =>
  new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
const earned = (shop: AffiliateShop, currency: string) =>
  shop.earned == null ? '—' : formatLocalMoney(shop.earned, currency);

/** The shops that joined through this affiliate, and what each earned them (web: /affiliate/sellers). */
export function AffiliateSellersScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<ShoppingStackParamList>>();
  const { data, error, isRefreshing, load, refresh } = useMyAffiliate('Could not load your sellers. Please try again.');
  const shopRate = data?.rates.shop ?? 0;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />}
    >
      <AppText variant="bodyMedium" color="textSecondary">
        {shopRate > 0
          ? `Shops that joined through you. You earn ${shopRate}% of every subscription fee they pay.`
          : 'Shops that joined through you.'}
      </AppText>

      {error && !data ? <ErrorState message={error} onAction={() => void load()} style={styles.error} /> : null}

      {data ? (
        data.shops.length ? (
          data.shops.map((row) => (
            <View key={row._id} style={styles.card}>
              <AppText variant="label">{row.name}</AppText>
              <AppText variant="bodySmall" color="textSecondary">
                Joined {dateOf(row.joinedAt)} · You earned {earned(row, data.currency)}
              </AppText>
            </View>
          ))
        ) : (
          <>
            <AppText variant="bodyMedium">
              No sellers yet. Send your seller link to someone who wants to sell on AFOMA.
            </AppText>
            <AppButton label="Get Your Link" onPress={() => navigation.navigate('AffiliateLinks')} />
          </>
        )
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
  error: {
    marginHorizontal: 0,
    alignSelf: 'stretch',
  },
});
