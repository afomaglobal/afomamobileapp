import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SellerStackParamList } from '../../../../app/navigation/sellerTypes';
import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { ListAmount, ListCard, ListText } from '../../../../components/list/ListCard';
import { filterGroup, ListTop } from '../../../../components/list/ListTop';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, shadows, spacing } from '../../../../design-system';
import { AdminCommissionCardSkeleton } from '../../../admin/commission/components/AdminCommissionCardSkeleton';
import { fetchCreatorWallet } from '../api/sellerMembershipApi';
import type { CreatorWalletSummary } from '../types/sellerMembership';
import {
  entryAmount,
  entryCount,
  entryDay,
  entryDetail,
  entryTitle,
  findEntries,
  inWalletFilter,
  walletBalance,
  walletFilters,
  type WalletFilter,
} from '../utils/sellerWallet';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerCreatorWallet'>;

const SKELETON_ITEMS = ['w1', 'w2', 'w3'] as const;

/** The seller's credit, and what added to it or used it (web: /seller/creator-wallet). */
export function SellerCreatorWalletScreen({ route }: Props) {
  const insets = useSafeAreaInsets();
  const { sellerId } = route.params;
  const [wallet, setWallet] = useState<CreatorWalletSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<WalletFilter>('');

  const load = useCallback(async () => {
    try {
      setFailed(false);
      setWallet(await fetchCreatorWallet(sellerId));
    } catch {
      setFailed(true);
    }
  }, [sellerId]);

  useEffect(() => {
    void load();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const entries = wallet?.transactions ?? [];
  const found = findEntries(entries, search);
  const rows = inWalletFilter(found, filter);

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      data={rows}
      keyExtractor={(row) => row._id}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={colors.primary} />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <AppText variant="bodySmall" color="textSecondary">
            Credit from AFOMA. Use it for plan payments.
          </AppText>
          {wallet ? (
            <View style={styles.balance}>
              <AppText variant="bodySmall" color="textSecondary">
                Available Credit
              </AppText>
              <AppText variant="h2">{walletBalance(wallet)}</AppText>
            </View>
          ) : null}
          {entries.length ? (
            <ListTop
              search={search}
              onSearch={setSearch}
              placeholder="Search reward or payment"
              searchLabel="Search wallet"
              groups={[filterGroup('Show', walletFilters(found), filter, setFilter)]}
              count={entryCount(rows.length, entries.length)}
            />
          ) : null}
          {failed ? (
            <ErrorState message="Could not load your wallet. Please try again." onAction={() => void load()} />
          ) : null}
          {!wallet && !failed ? SKELETON_ITEMS.map((key) => <AdminCommissionCardSkeleton key={key} />) : null}
        </View>
      }
      ListEmptyComponent={
        !wallet ? null : entries.length ? (
          <EmptyState title="Nothing Found" message="Try another search or filter." />
        ) : (
          <EmptyState title="Nothing here yet" message="Credit you earn from seller rewards will show here." />
        )
      }
      renderItem={({ item: row }) => (
        <ListCard top title={entryTitle(row)} end={<ListAmount value={entryAmount(row)} lines={[entryDay(row)]} />}>
          {entryDetail(row) ? <ListText lines={2}>{entryDetail(row)}</ListText> : null}
        </ListCard>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  header: { gap: spacing.md, paddingBottom: spacing.md },
  separator: { height: spacing.md },
  balance: {
    padding: spacing.lg,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.xs,
    ...shadows.card,
  },
});
