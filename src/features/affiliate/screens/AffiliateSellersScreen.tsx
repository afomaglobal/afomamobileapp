import { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ShoppingStackParamList } from '../../../app/navigation/types';
import { EmptyState } from '../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { ListAmount, ListCard, ListText } from '../../../components/list/ListCard';
import { filterGroup, ListTop } from '../../../components/list/ListTop';
import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import { AdminCommissionCardSkeleton } from '../../admin/commission/components/AdminCommissionCardSkeleton';
import { useMyAffiliate } from '../hooks/useMyAffiliate';
import {
  earnedLine,
  findShops,
  inShopFilter,
  joinedText,
  shopCount,
  shopFilters,
  type ShopFilter,
} from '../utils/affiliateShops';

const SKELETON_ITEMS = ['s1', 's2', 's3'] as const;

/** The shops that joined through this affiliate, and what each earned them (web: /affiliate/sellers). */
export function AffiliateSellersScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<ShoppingStackParamList>>();
  const { data, error, isRefreshing, load, refresh } = useMyAffiliate('Could not load your sellers. Please try again.');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ShopFilter>('');
  const shopRate = data?.rates.shop ?? 0;
  const found = findShops(data?.shops ?? [], search);
  const rows = inShopFilter(found, filter);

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
        <RefreshControl refreshing={isRefreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <AppText variant="bodySmall" color="textSecondary">
            {shopRate > 0
              ? `Shops that joined through you. You earn ${shopRate}% of every subscription fee they pay.`
              : 'Shops that joined through you.'}
          </AppText>
          {data?.shops.length ? (
            <ListTop
              search={search}
              onSearch={setSearch}
              placeholder="Search shop"
              searchLabel="Search sellers"
              groups={[filterGroup('Show', shopFilters(found), filter, setFilter)]}
              count={shopCount(rows.length)}
            />
          ) : null}
          {error && !data ? <ErrorState message={error} onAction={() => void load()} /> : null}
          {!data && !error ? SKELETON_ITEMS.map((key) => <AdminCommissionCardSkeleton key={key} />) : null}
        </View>
      }
      ListEmptyComponent={
        !data ? null : data.shops.length ? (
          <EmptyState title="Nothing Found" message="Try another search or filter." />
        ) : (
          <View style={styles.none}>
            <EmptyState title="No sellers yet" message="Send your seller link to someone who wants to sell on AFOMA." />
            <AppButton label="Get Your Link" fullWidth onPress={() => navigation.navigate('AffiliateLinks')} />
          </View>
        )
      }
      renderItem={({ item: row }) => {
        const { storeSlug } = row;
        const earned = earnedLine(row, data?.currency ?? '');
        const hasAmount = row.earned != null && Boolean(earned.hint);
        return (
          <ListCard
            top
            title={row.name}
            image={row.logo || null}
            onPress={storeSlug ? () => navigation.navigate('SellerShop', { slug: storeSlug }) : undefined}
            end={
              <>
                {hasAmount ? <ListAmount value={earned.value} lines={[earned.hint]} /> : null}
                {storeSlug ? <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} /> : null}
              </>
            }
          >
            {row.joinedAt ? <ListText>{joinedText(row)}</ListText> : null}
            {hasAmount ? null : <ListText>{[earned.value, earned.hint].filter(Boolean).join(', ')}</ListText>}
          </ListCard>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  header: { gap: spacing.md, paddingBottom: spacing.md },
  separator: { height: spacing.md },
  none: { gap: spacing.md },
});
