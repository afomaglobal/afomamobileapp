import { useCallback } from 'react';
import { FlatList, Image, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { navigateToShop } from '../../../app/navigation/shoppingNavigation';
import type { ShoppingStackParamList } from '../../../app/navigation/types';
import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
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
    const logo = getSellerAvatarUrl(shop);
    return (
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${name}`}
          onPress={() => navigateToShop(navigation, shop.storeSlug ?? '')}
          style={({ pressed }) => [styles.shop, pressed && styles.pressed]}
        >
          {logo ? (
            <Image source={{ uri: logo }} style={styles.logo} resizeMode="cover" />
          ) : (
            <View style={[styles.logo, styles.logoPlaceholder]}>
              <AppText variant="label" color="primary">
                {getSellerInitials(shop)}
              </AppText>
            </View>
          )}
          <View style={styles.text}>
            <AppText variant="bodyMedium" numberOfLines={1}>
              {name}
            </AppText>
            <AppText variant="caption" color="textSecondary" numberOfLines={1}>
              {isOpen ? (getSellerLocationLabel(shop) ?? '') : 'Closed for now'}
            </AppText>
          </View>
        </Pressable>
        {/* An unfollowed shop stays listed until the screen is left, so a slip can be undone. */}
        <FollowShopButton sellerId={shop._id} shopName={name} />
      </View>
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
            We tell you when a shop you follow adds something new.
          </AppText>
        ) : null
      }
      ListEmptyComponent={
        error ? (
          <ErrorState message={error} onAction={() => void reload()} style={styles.error} />
        ) : isLoaded ? (
          <View style={styles.empty}>
            <AppText variant="h3">You don&apos;t follow any shops yet</AppText>
            <AppText variant="bodySmall" color="textSecondary" style={styles.centered}>
              Tap Follow on a shop you like to hear about its new products.
            </AppText>
          </View>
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
  content: {
    flexGrow: 1,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  shop: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  logo: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
  },
  logoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  text: {
    flex: 1,
    gap: spacing.xs,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  centered: {
    textAlign: 'center',
  },
  error: {
    marginHorizontal: 0,
    alignSelf: 'stretch',
  },
  pressed: {
    opacity: 0.88,
  },
});
