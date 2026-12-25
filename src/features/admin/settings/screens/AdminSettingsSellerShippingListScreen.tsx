import { useCallback, useRef } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { ListCard, ListText } from '../../../../components/list/ListCard';
import { filterGroup, ListTop } from '../../../../components/list/ListTop';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import type { AdminSellerListItem } from '../../seller-management/types/adminSellerManagement';
import { sellerPlace, shippingFilters, shippingProblem, shopName } from '../../seller-management/utils/adminSellerList';
import { useAdminSellerShippingList } from '../hooks/useAdminSellerShippingList';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminSettingsSellerShippingList'>;

const RETURN_TO = authReturnTo.adminSettingsSellerShippingList();

/** Every seller, and whether they can ship. Tap one for their shipping settings. */
export function AdminSettingsSellerShippingListScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAdmin(RETURN_TO);
  const {
    sellers,
    totalSellers,
    searchInput,
    setSearchInput,
    filter,
    setFilter,
    counts,
    isLoading,
    isRefreshing,
    isLoadingMore,
    error,
    refresh,
    loadMore,
  } = useAdminSellerShippingList(isAuthorized);

  // Only when the screen is opened: a new search or filter loads by itself.
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useFocusEffect(
    useCallback(() => {
      if (isAuthorized) void refreshRef.current();
    }, [isAuthorized]),
  );

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  const narrowed = Boolean(searchInput.trim()) || filter !== 'all';
  const loadingFirst = (isLoading || isRefreshing) && sellers.length === 0 && !error;

  const renderItem = ({ item: seller }: { item: AdminSellerListItem }) => {
    const place = sellerPlace(seller);
    return (
      <ListCard
        title={shopName(seller)}
        image={seller.storeLogo?.trim() || seller.userProfile?.trim() || null}
        status={shippingProblem(seller)}
        onPress={() =>
          navigation.navigate('AdminSettingsSellerShippingEdit', { sellerId: seller._id, initialSeller: seller })
        }
      >
        {place ? <ListText>{place}</ListText> : null}
      </ListCard>
    );
  };

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      data={sellers}
      keyExtractor={(seller) => seller._id}
      renderItem={renderItem}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      onEndReached={loadMore}
      onEndReachedThreshold={0.4}
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <AppText variant="bodySmall" color="textSecondary">
            Open a seller to set up their shipping. They need a way to ship at home and one abroad.
          </AppText>
          <ListTop
            search={searchInput}
            onSearch={setSearchInput}
            placeholder="Search name, shop or email"
            searchLabel="Search sellers by name, email, shop or phone"
            groups={[filterGroup('Show', shippingFilters(counts), filter, setFilter)]}
            count={totalSellers > 0 ? `${totalSellers} ${totalSellers === 1 ? 'seller' : 'sellers'}` : undefined}
          />
          {error ? <ErrorState message={error} onAction={() => void refresh()} style={styles.error} /> : null}
          {loadingFirst ? [1, 2, 3].map((key) => <View key={key} style={styles.skeleton} />) : null}
        </View>
      }
      ListEmptyComponent={
        !loadingFirst && !error ? (
          <EmptyState
            title="No sellers found"
            message={narrowed ? 'Try another search or filter.' : 'Sellers appear here once they register.'}
          />
        ) : null
      }
      ListFooterComponent={isLoadingMore ? <ActivityIndicator color={colors.primary} style={styles.more} /> : null}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  header: { gap: spacing.md, paddingBottom: spacing.md },
  separator: { height: spacing.md },
  error: { alignSelf: 'stretch', marginHorizontal: 0 },
  skeleton: { height: 80, borderRadius: radius.large, backgroundColor: colors.surfaceMuted },
  more: { paddingVertical: spacing.lg },
});
