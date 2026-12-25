import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { navigateToCartTab, navigateToCategoryTab } from '../../../app/navigation/shoppingNavigation';
import type { ShoppingStackParamList } from '../../../app/navigation/types';
import { usePricing } from '../../../app/providers/PricingProvider';
import { EmptyState } from '../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { ProductCard } from '../../../components/ecommerce/ProductCard';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import type { WishlistRow } from '../../../services/api/wishlistApi';
import type { Product } from '../../../services/types/product';
import { useAuth } from '../../auth/hooks/useAuth';
import { useRequireAuth } from '../../auth/hooks/useRequireAuth';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { resolveAuthUserId } from '../../auth/utils/resolveAuthUserId';
import { OrderButton } from '../../orders/components/OrderCards';
import { useCart } from '../../cart/hooks/useCart';
import { addProductToCart } from '../../cart/utils/addProductToCart';
import { ProductGridSkeleton } from '../../products/components/ProductGridSkeleton';
import { isProductHiddenInApp } from '../../products/utils/mobileCatalogPolicy';
import { applyProductPricing, isProductOutOfStockForListing } from '../../products/utils/productDisplay';
import { isServiceProduct } from '../../services/utils/isServiceProduct';
import { navigateToCatalogListing } from '../../services/utils/serviceDetailNavigation';
import { useWishlist } from '../useWishlist';

type Props = NativeStackScreenProps<ShoppingStackParamList, 'Wishlist'>;

const RETURN_TO = authReturnTo.wishlist();

/** Percent the price went down since the product was saved; 0 under 5%, so exchange rates don't count. */
function getPriceDrop({ product, savedPrice }: WishlistRow): number {
  const priced = product.productType === 'Customizable' ? product.variations?.[0] : product;
  const now = Number(priced?.finalPrice || priced?.price);
  if (!savedPrice || !(now > 0)) {
    return 0;
  }
  const percent = Math.round((1 - now / savedPrice) * 100);
  return percent >= 5 ? percent : 0;
}

export function WishlistScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const columns = width >= 900 ? 4 : width >= 600 ? 3 : 2;
  // A fixed width, so a last card on its own is as wide as the others.
  const cellWidth = Math.floor((width - 2 * spacing.md - (columns - 1) * spacing.md) / columns);
  const { isAuthorized } = useRequireAuth(RETURN_TO);
  const { user } = useAuth();
  const userId = resolveAuthUserId(user);
  const { userInfo } = usePricing();
  const { cart } = useCart();
  const { rows, status, reload } = useWishlist();
  const [addingId, setAddingId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (isAuthorized) {
        reload();
      }
    }, [isAuthorized, reload]),
  );

  const items = useMemo(() => {
    const shown = rows.filter((row) => !isProductHiddenInApp(row.product));
    const priced = applyProductPricing(
      shown.map((row) => row.product),
      userInfo,
    );
    return shown.map((row, index) => ({ product: priced[index] ?? row.product, priceDrop: getPriceDrop(row) }));
  }, [rows, userInfo]);

  const cartProductIds = useMemo(
    () => new Set(Object.values(cart ?? {}).map((line) => String(line?.productData?._id ?? ''))),
    [cart],
  );

  const handleAdd = async (product: Product) => {
    setAddingId(String(product._id));
    try {
      await addProductToCart(userId, product, userInfo);
    } catch (error) {
      Alert.alert('Cart', getErrorMessage(error, 'Could not add this item to your cart.'));
    } finally {
      setAddingId(null);
    }
  };

  const getAction = (product: Product): { label: string; onPress: () => void; isAdd?: boolean } => {
    const open = () => navigateToCatalogListing(navigation, product);
    if (isServiceProduct(product)) {
      return { label: 'Book', onPress: open };
    }
    if (isProductOutOfStockForListing(product)) {
      return { label: 'View Product', onPress: open };
    }
    if (product.productType === 'Customizable') {
      return { label: 'Choose Options', onPress: open };
    }
    if (cartProductIds.has(String(product._id))) {
      return { label: 'View in Cart', onPress: () => navigateToCartTab(navigation) };
    }
    return { label: 'Add to Cart', onPress: () => void handleAdd(product), isAdd: true };
  };

  if (!isAuthorized) {
    return <View style={styles.screen} />;
  }

  if (items.length === 0 && status !== 'ready') {
    return (
      <View style={[styles.screen, styles.content]}>
        {status === 'error' ? (
          <ErrorState message="We couldn't load your wishlist." onAction={reload} />
        ) : (
          <ProductGridSkeleton count={4} horizontalPadding={spacing.md} />
        )}
      </View>
    );
  }

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      data={items}
      key={columns}
      numColumns={columns}
      columnWrapperStyle={styles.row}
      keyExtractor={(item) => String(item.product._id)}
      refreshing={status === 'loading'}
      onRefresh={reload}
      ListHeaderComponent={
        items.length ? (
          <AppText variant="bodySmall" color="textSecondary" style={styles.count}>
            {items.length === 1 ? '1 saved item' : `${items.length} saved items`}
          </AppText>
        ) : null
      }
      ListEmptyComponent={
        <EmptyState
          title="Your wishlist is empty"
          message="Tap the heart on any product to save it here for later."
          actionLabel="Browse Products"
          onAction={() => navigateToCategoryTab(navigation)}
        />
      }
      renderItem={({ item: { product, priceDrop } }) => {
        const { label, onPress, isAdd } = getAction(product);
        return (
          <View style={[styles.cell, { width: cellWidth }]}>
            <ProductCard
              product={product}
              onPress={(pressed) => navigateToCatalogListing(navigation, pressed)}
              variant="elevated"
              layout="marketplace"
              showSeller
            />
            {/* Kept at the bottom, so the buttons of a row line up. "Out of stock" is on the card. */}
            <AppText variant="caption" color="success" numberOfLines={1} style={styles.priceDrop}>
              {priceDrop ? `Price down ${priceDrop}%` : ' '}
            </AppText>
            <OrderButton
              label={label}
              kind={isAdd ? 'main' : 'quiet'}
              accessibilityLabel={`${label}: ${product.productName ?? 'Item'}`}
              loading={addingId === String(product._id)}
              onPress={onPress}
            />
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
  },
  count: {
    marginBottom: spacing.md,
  },
  row: {
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  cell: {
    gap: spacing.xs,
  },
  priceDrop: {
    marginTop: 'auto',
  },
});
