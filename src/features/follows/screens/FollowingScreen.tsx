import { useCallback } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { navigateToCategoryTab, navigateToShop } from '../../../app/navigation/shoppingNavigation';
import type { ShoppingStackParamList } from '../../../app/navigation/types';
import { EmptyState } from '../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { ListCard, ListText } from '../../../components/list/ListCard';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import type { FollowedShop } from '../../../services/api/followsApi';
import { useRequireAuth } from '../../auth/hooks/useRequireAuth';
import { authReturnTo } from '../../auth/utils/authNavigation';
import {
  getSellerAvatarUrl,
  getSellerInitials,
  getSellerLocationLabel,
  getSellerStoreTitle,
} from '../../shop/utils/sellerDisplay';
import { FollowShopButton } from '../components/FollowShopButton';
import { useFollowedShops } from '../hooks/useFollowedShops';

type Props = NativeStackScreenProps<ShoppingStackParamList, 'Following'>;

const RETURN_TO = authReturnTo.following();

export function FollowingScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAuth(RETURN_TO);
  const { shops, isLoading, isLoaded, error, reload } = useFollowedShops();

  useFocusEffect(
    useCallback(() => {
      if (isAuthorized) {
        void reload();
      }
    }, [isAuthorized, reload]),
  );

  if (!isAuthorized) {
    return <View style={styles.screen} />;
  }

  const renderShop = ({ item: { shop, isOpen } }: { item: FollowedShop }) => {
    const name = getSellerStoreTitle(shop);
    return (
      <ListCard
        title={name}
        image={getSellerAvatarUrl(shop)}
        initials={getSellerInitials(shop)}
        accessibilityLabel={`Open ${name}`}
        onPress={() => navigateToShop(navigation, shop.storeSlug ?? '')}
        // An unfollowed shop stays listed until the screen is left, so a slip can be undone.
        action={<FollowShopButton sellerId={shop._id} shopName={name} style={styles.follow} />}
      >
        <ListText>{isOpen ? (getSellerLocationLabel(shop) ?? '') : 'Closed for now'}</ListText>
      </ListCard>
    );
  };

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      data={shops}
      keyExtractor={({ shop }) => shop._id ?? shop.storeSlug ?? ''}
      renderItem={renderShop}
      refreshing={isLoading}
      onRefresh={() => void reload()}
      ListHeaderComponent={
        shops.length > 0 ? (
          <AppText variant="bodySmall" color="textSecondary">
            {`${shops.length} ${shops.length === 1 ? 'shop' : 'shops'} · `}
            We tell you when a shop you follow adds something new.
          </AppText>
        ) : null
      }
      ListEmptyComponent={
        error ? (
          <ErrorState message={error} onAction={() => void reload()} style={styles.error} />
        ) : isLoaded ? (
          <EmptyState
            title="You don't follow any shops yet"
            message="Tap Follow on a shop you like to hear about its new products."
            actionLabel="Browse Products"
            onAction={() => navigateToCategoryTab(navigation)}
          />
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: { flexGrow: 1, padding: spacing.md, gap: spacing.md },
  follow: { minWidth: 104 },
  error: {
    marginHorizontal: 0,
    alignSelf: 'stretch',
  },
});
