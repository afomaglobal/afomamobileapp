import { useState } from 'react';
import { Image, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { PressableScale } from '../../components/motion';
import { AppBadge } from '../ui/AppBadge';
import { AppText } from '../ui/AppText';
import { colors, radius, shadows, spacing } from '../../design-system';
import type { Product } from '../../services/types/product';
import {
  getProductCompareAtPrice,
  getProductDiscountPercent,
  getProductDisplayName,
  getProductImageUrl,
  getProductPrice,
  getSellerDisplayName,
  isProductOutOfStockForListing,
} from '../../features/products/utils/productDisplay';
import {
  ListingTypeCornerBadge,
  ListingTypeImageCaption,
} from '../../features/products/components/ListingTypeBadge';
import { ProductHeart } from '../../features/wishlist/components/ProductHeart';
import { ProductPrice } from './ProductPrice';
import { Rating } from './Rating';
import { Text } from '../ui/nativeText';

type ProductCardVariant = 'default' | 'elevated';
/** 'plain' is 'marketplace' without the box: the photo straight on the page (category screens). */
type ProductCardLayout = 'default' | 'marketplace' | 'plain' | 'shop';

const MARKETPLACE_NAME_LINE_HEIGHT = 18;
const MARKETPLACE_NAME_LINES = 2;
const MARKETPLACE_SELLER_LINE_HEIGHT = 16;

export interface ProductCardProps {
  product: Product;
  onPress: (product: Product) => void;
  variant?: ProductCardVariant;
  layout?: ProductCardLayout;
  showSeller?: boolean;
  badgeLabel?: string;
  showRating?: boolean;
  rating?: number;
  reviewCount?: number;
  onCartPress?: (product: Product) => void;
  style?: StyleProp<ViewStyle>;
}

export function ProductCard({
  product,
  onPress,
  variant = 'default',
  layout = 'default',
  showSeller = false,
  badgeLabel,
  showRating = false,
  rating,
  reviewCount,
  onCartPress,
  style,
}: ProductCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = getProductImageUrl(product);
  const showImage = Boolean(imageUrl) && !imageFailed;
  const isElevated = variant === 'elevated';
  const isPlain = layout === 'plain';
  const isMarketplace = layout === 'marketplace' || isPlain;
  const isShop = layout === 'shop';
  const outOfStock = isProductOutOfStockForListing(product);
  const sellerName = getSellerDisplayName(product);
  const discountPercent = getProductDiscountPercent(product);
  const resolvedBadge =
    badgeLabel ??
    (outOfStock ? 'Out of stock' : discountPercent && discountPercent > 0 ? 'Sale' : undefined);

  const cardBody = (
    <>
      <View
        style={[
          styles.imageWrap,
          isElevated && styles.imageWrapElevated,
          isMarketplace && styles.imageWrapMarketplace,
          isPlain && styles.imageWrapPlain,
          isShop && styles.imageWrapShop,
        ]}
      >
        {showImage ? (
          <Image
            source={{ uri: imageUrl }}
            style={styles.image}
            resizeMode="cover"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <AppText variant="caption" color="textMuted">
              No image
            </AppText>
          </View>
        )}

        {resolvedBadge ? (
          <View style={styles.badgeWrap}>
            <AppBadge
              label={resolvedBadge}
              variant={outOfStock ? 'neutral' : resolvedBadge === 'Sale' ? 'sale' : isShop ? 'warning' : 'success'}
            />
          </View>
        ) : null}

        <ListingTypeCornerBadge product={product} />
        <ListingTypeImageCaption product={product} />

        {product._id ? (
          <View style={styles.wishlistWrap}>
            <ProductHeart productId={product._id} />
          </View>
        ) : null}
      </View>

      <View style={[styles.content, isMarketplace && styles.contentMarketplace, isPlain && styles.contentPlain, isShop && styles.contentShop]}>
        <AppText
          variant="label"
          numberOfLines={MARKETPLACE_NAME_LINES}
          style={[
            styles.name,
            isElevated && styles.nameElevated,
            isMarketplace && styles.nameMarketplace,
            isShop && styles.nameShop,
          ]}
        >
          {getProductDisplayName(product)}
        </AppText>

        {isShop && showRating && typeof rating === 'number' && rating > 0 ? (
          <Rating value={rating} size="sm" showValue reviewCount={reviewCount} />
        ) : null}

        {isMarketplace && showSeller ? (
          <AppText
            variant="caption"
            color="textSecondary"
            numberOfLines={1}
            style={styles.sellerMarketplace}
          >
            {sellerName ?? ' '}
          </AppText>
        ) : null}

        {isShop ? (
          <View style={styles.shopPriceRow}>
            <ProductPrice
              price={getProductPrice(product)}
              compareAtPrice={getProductCompareAtPrice(product)}
              discountPercent={discountPercent}
              size="md"
              layout="marketplace"
              style={styles.shopPrice}
            />
            {onCartPress ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`View ${getProductDisplayName(product)}`}
                onPress={() => onCartPress(product)}
                style={({ pressed }) => [styles.shopCartButton, pressed && styles.shopCartButtonPressed]}
              >
                <Text style={styles.shopCartGlyph}>🛒</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={isMarketplace ? styles.marketplacePriceAnchor : undefined}>
            <ProductPrice
              price={getProductPrice(product)}
              compareAtPrice={getProductCompareAtPrice(product)}
              discountPercent={discountPercent}
              size={isElevated || isMarketplace ? 'md' : 'sm'}
              layout={isMarketplace ? 'marketplace' : 'inline'}
            />
          </View>
        )}

        {!isShop && showRating && typeof rating === 'number' && rating > 0 ? (
          <Rating value={rating} size="sm" reviewCount={reviewCount} />
        ) : null}

        {!isMarketplace && showSeller && sellerName ? (
          <AppText variant="caption" color="textMuted" numberOfLines={1} style={styles.seller}>
            {sellerName}
          </AppText>
        ) : null}
      </View>
    </>
  );

  if (isMarketplace) {
    return (
      <View style={[styles.cardHost, style]}>
        <PressableScale
          expand
          accessibilityRole="button"
          accessibilityLabel={`View ${getProductDisplayName(product)}`}
          onPress={() => onPress(product)}
          style={
            isPlain
              ? styles.cardPlain
              : [styles.card, isElevated && styles.cardElevated, styles.cardMarketplace]
          }
        >
          {cardBody}
        </PressableScale>
      </View>
    );
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`View ${getProductDisplayName(product)}`}
      onPress={() => onPress(product)}
      style={[
        styles.card,
        isElevated && styles.cardElevated,
        isShop && styles.cardShop,
        style,
      ]}
    >
      {cardBody}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  cardHost: {
    flex: 1,
    alignSelf: 'stretch',
  },
  card: {
    width: '100%',
    borderRadius: radius.large,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  cardElevated: {
    borderColor: colors.borderStrong,
    ...shadows.card,
  },
  cardMarketplace: {
    flex: 1,
    alignSelf: 'stretch',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  cardPlain: {
    flex: 1,
    alignSelf: 'stretch',
    width: '100%',
  },
  cardShop: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  pressed: {
    opacity: 0.94,
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: colors.surfaceSecondary,
  },
  imageWrapElevated: {
    aspectRatio: 1,
    borderRadius: radius.xl,
  },
  imageWrapMarketplace: {
    aspectRatio: 1,
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceSecondary,
  },
  imageWrapPlain: {
    borderRadius: radius.medium,
    overflow: 'hidden',
  },
  imageWrapShop: {
    aspectRatio: 1,
    borderTopLeftRadius: radius.large,
    borderTopRightRadius: radius.large,
    backgroundColor: colors.surfaceMuted,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.sm,
  },
  badgeWrap: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
  },
  wishlistWrap: {
    position: 'absolute',
    bottom: spacing.sm,
    right: spacing.sm,
  },
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  contentMarketplace: {
    flex: 1,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.xs,
    alignItems: 'stretch',
  },
  contentPlain: {
    paddingHorizontal: 0,
    paddingBottom: 0,
  },
  contentShop: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.xs,
  },
  name: {
    minHeight: 36,
  },
  nameElevated: {
    minHeight: 34,
  },
  nameMarketplace: {
    minHeight: MARKETPLACE_NAME_LINE_HEIGHT * MARKETPLACE_NAME_LINES,
    textAlign: 'left',
    fontWeight: '700',
    lineHeight: MARKETPLACE_NAME_LINE_HEIGHT,
    color: colors.textPrimary,
  },
  nameShop: {
    minHeight: MARKETPLACE_NAME_LINE_HEIGHT * MARKETPLACE_NAME_LINES,
    fontWeight: '600',
    lineHeight: MARKETPLACE_NAME_LINE_HEIGHT,
    color: colors.textPrimary,
  },
  seller: {
    textDecorationLine: 'underline',
  },
  sellerMarketplace: {
    minHeight: MARKETPLACE_SELLER_LINE_HEIGHT,
    textAlign: 'left',
    lineHeight: MARKETPLACE_SELLER_LINE_HEIGHT,
  },
  marketplacePriceAnchor: {
    marginTop: 'auto',
  },
  shopPriceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  shopPrice: {
    flex: 1,
  },
  shopCartButton: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: colors.borderForm,
  },
  shopCartButtonPressed: {
    backgroundColor: colors.primaryPressed,
  },
  shopCartGlyph: {
    fontSize: 16,
    lineHeight: 18,
    color: colors.textInverse,
  },
});
