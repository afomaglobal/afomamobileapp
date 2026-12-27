import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SellerStackParamList } from '../../../../app/navigation/sellerTypes';
import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { ListAmount, ListCard, ListText } from '../../../../components/list/ListCard';
import { filterGroup, ListTop } from '../../../../components/list/ListTop';
import { AppText } from '../../../../components/ui/AppText';
import { colors, spacing } from '../../../../design-system';
import { getErrorMessage } from '../../../../services/api/errors';
import { AdminCommissionCardSkeleton } from '../../../admin/commission/components/AdminCommissionCardSkeleton';
import { AdminProductCardActionsMenu } from '../../../admin/product-management/components/AdminProductCardActionsMenu';
import { useAuth } from '../../../auth/hooks/useAuth';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { resolveAuthUserId } from '../../../auth/utils/resolveAuthUserId';
import { useRequireSeller } from '../../hooks/useRequireSeller';
import { SendOfferSheet } from '../components/SendOfferSheet';
import { getSellerOffers, type SellerOfferItem } from '../sellerOffersApi';
import {
  buyersLabel,
  canOffer,
  findOffers,
  inOfferFilter,
  OFFER_PLACES,
  offerFilters,
  offerDay,
  offerHint,
  offerPlace,
  offerStatus,
  type OfferFilter,
  type OfferPlace,
} from '../sellerOffersList';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerOffers'>;

const RETURN_TO = authReturnTo.sellerOffers();
const SKELETON_ITEMS = ['o1', 'o2', 'o3'] as const;

/** Products buyers saved or left in their cart. The seller sends those buyers a coupon. */
export function SellerOffersScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized, sellerId } = useRequireSeller(RETURN_TO);
  const { user } = useAuth();
  const userId = resolveAuthUserId(user);
  const [items, setItems] = useState<SellerOfferItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offering, setOffering] = useState<SellerOfferItem | null>(null);
  const [menuItem, setMenuItem] = useState<SellerOfferItem | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<OfferFilter>('');
  const [place, setPlace] = useState<OfferPlace>('');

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

  const found = findOffers(items, { place, search });
  const rows = inOfferFilter(found, filter);
  const skeleton = isLoading && items.length === 0 && !error;
  const openCoupons = () => navigation.navigate('SellerCoupons');

  return (
    <>
      <FlatList
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        data={rows}
        keyExtractor={(item) => `${item.source}-${item.product._id}`}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={
          <RefreshControl refreshing={isLoading && !skeleton} onRefresh={() => void load()} tintColor={colors.primary} />
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText variant="bodySmall" color="textSecondary">
              Buyers who want your products but haven&apos;t bought yet. Send them a coupon to help them decide.
            </AppText>
            <ListTop
              search={search}
              onSearch={setSearch}
              placeholder="Search product"
              searchLabel="Search offers"
              groups={[
                filterGroup('Show', offerFilters(found), filter, setFilter),
                filterGroup('Where', OFFER_PLACES, place, setPlace),
              ]}
              count={rows.length ? `${rows.length} ${rows.length === 1 ? 'product' : 'products'}` : undefined}
            />
            {error ? <ErrorState message={error} onAction={() => void load()} /> : null}
            {skeleton ? SKELETON_ITEMS.map((key) => <AdminCommissionCardSkeleton key={key} />) : null}
          </View>
        }
        ListEmptyComponent={
          error || isLoading ? null : (
            <EmptyState
              title={items.length ? 'Nothing Found' : 'Nobody is waiting right now'}
              message={
                items.length
                  ? 'Try another search or filter.'
                  : 'Products that buyers save, or leave in their cart for 24 hours, show up here.'
              }
            />
          )
        }
        renderItem={({ item }) => (
          <ListCard
            top
            title={item.product.name}
            image={item.product.image ?? null}
            status={canOffer(item) ? null : offerStatus(item)}
            end={<ListAmount value={buyersLabel(item.buyers)} lines={[offerDay(item)]} />}
            onPress={() => (canOffer(item) ? setOffering(item) : setMenuItem(item))}
            onMenuPress={() => setMenuItem(item)}
          >
            <ListText>{offerPlace(item)}</ListText>
            {offerHint(item) ? <ListText lines={2}>{offerHint(item)}</ListText> : null}
            {canOffer(item) ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Send offer for ${item.product.name}`}
                onPress={() => setOffering(item)}
                hitSlop={spacing.sm}
                style={({ pressed }) => [styles.send, pressed && styles.pressed]}
              >
                <AppText variant="bodySmall" color="textLink" style={styles.sendText}>
                  Send Offer
                </AppText>
              </Pressable>
            ) : null}
          </ListCard>
        )}
      />
      <AdminProductCardActionsMenu
        visible={Boolean(menuItem)}
        productName={menuItem?.product.name}
        actions={[
          { id: 'edit', label: 'Send Offer', disabled: !menuItem || !canOffer(menuItem) },
          { id: 'view', label: 'Manage Coupons' },
        ]}
        onClose={() => setMenuItem(null)}
        onSelect={(action) => {
          setMenuItem(null);
          if (action === 'edit') setOffering(menuItem);
          else openCoupons();
        }}
      />
      <SendOfferSheet
        item={offering}
        sellerId={sellerId}
        userId={userId}
        onClose={() => setOffering(null)}
        onSent={(sent) => {
          setOffering(null);
          Alert.alert('Offer Sent', `Your coupon went to ${buyersLabel(sent)}.`);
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
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  header: { gap: spacing.md, paddingBottom: spacing.md },
  separator: { height: spacing.md },
  send: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  sendText: { fontWeight: '600', textDecorationLine: 'underline' },
  pressed: { opacity: 0.7 },
});
