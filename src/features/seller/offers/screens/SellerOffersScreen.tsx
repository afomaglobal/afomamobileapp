import { useCallback, useState } from 'react';
import { Alert, FlatList, Image, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SellerStackParamList } from '../../../../app/navigation/sellerTypes';
import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { AppBadge } from '../../../../components/ui/AppBadge';
import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import { getErrorMessage } from '../../../../services/api/errors';
import { useAuth } from '../../../auth/hooks/useAuth';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { resolveAuthUserId } from '../../../auth/utils/resolveAuthUserId';
import { formatSellerCouponExpiration as formatDay } from '../../coupons/utils/sellerCouponDisplay';
import { useRequireSeller } from '../../hooks/useRequireSeller';
import { SendOfferSheet, buyersLabel } from '../components/SendOfferSheet';
import { getSellerOffers, type SellerOfferItem } from '../sellerOffersApi';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerOffers'>;

const RETURN_TO = authReturnTo.sellerOffers();

/** Products buyers saved or left in their cart, each with one button to send those buyers a coupon. */
export function SellerOffersScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized, sellerId } = useRequireSeller(RETURN_TO);
  const { user } = useAuth();
  const userId = resolveAuthUserId(user);
  const [items, setItems] = useState<SellerOfferItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offering, setOffering] = useState<SellerOfferItem | null>(null);

  const load = useCallback(async () => {
    if (!isAuthorized || !sellerId) {
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      setItems(await getSellerOffers(sellerId));
    } catch (caught) {
      setError(getErrorMessage(caught, 'Could not load offers.'));
    } finally {
      setIsLoading(false);
    }
  }, [isAuthorized, sellerId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!isAuthorized || !sellerId || !userId) {
    return <View style={styles.screen} />;
  }

  return (
    <>
      <FlatList
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        data={items}
        keyExtractor={(item) => `${item.source}-${item.product._id}`}
        refreshing={isLoading}
        onRefresh={() => void load()}
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText variant="bodySmall" color="textSecondary">
              Buyers who want your products but haven&apos;t bought yet. Send them a coupon to help them decide.
            </AppText>
            {error ? <ErrorState message={error} onAction={() => void load()} /> : null}
          </View>
        }
        ListEmptyComponent={
          error || isLoading ? null : (
            <EmptyState
              title="Nobody is waiting right now"
              message="Products that buyers save, or leave in their cart for 24 hours, show up here."
            />
          )
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.row}>
              {item.product.image ? (
                <Image source={{ uri: item.product.image }} style={styles.image} />
              ) : (
                <View style={styles.image} />
              )}
              <View style={styles.text}>
                <AppText variant="label" numberOfLines={2}>
                  {item.product.name}
                </AppText>
                <AppText variant="caption" color="textSecondary">
                  {buyersLabel(item.buyers)} · {formatDay(item.lastAt)}
                </AppText>
                <AppBadge
                  label={item.source === 'cart' ? 'Left in cart' : 'On wishlist'}
                  variant={item.source === 'cart' ? 'warning' : 'primary'}
                />
              </View>
            </View>
            {item.waiting > 0 ? (
              <AppButton label="Send offer" fullWidth onPress={() => setOffering(item)} />
            ) : (
              <AppText variant="bodySmall" color="textSecondary">
                Offer sent {formatDay(item.lastOfferAt ?? undefined)}
              </AppText>
            )}
          </View>
        )}
      />
      <SendOfferSheet
        item={offering}
        sellerId={sellerId}
        userId={userId}
        onClose={() => setOffering(null)}
        onSent={(sent) => {
          setOffering(null);
          Alert.alert('Offer sent', `Your coupon went to ${buyersLabel(sent)}.`);
          void load();
        }}
        onCreateCoupon={() => {
          setOffering(null);
          navigation.navigate('SellerCouponForm', {});
        }}
      />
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
    gap: spacing.md,
  },
  header: {
    gap: spacing.md,
  },
  card: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  image: {
    width: 64,
    height: 64,
    borderRadius: radius.medium,
    backgroundColor: colors.surfaceMuted,
  },
  text: {
    flex: 1,
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
});
