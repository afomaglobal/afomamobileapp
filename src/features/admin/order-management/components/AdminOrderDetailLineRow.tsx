import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import type { CartLineItem } from '../../../../services/types/cart';
import { getProductDisplayName, getProductImageUrl } from '../../../products/utils/productDisplay';
import { formatLineVariations } from '../../../orders/utils/orderDisplay';
import { formatOrderLineVariantLabel } from '../../../orders/utils/orderDetailDisplay';
import { formatCodeMoney } from '../../../../utils/currencyFormat';
import { adminOrderLineCad, adminOrderLineSeller } from '../../utils/adminMoney';
import type { AdminOrderDetail } from '../types/adminOrderManagement';
import { ServiceAppointmentDetails } from '../../../services/components/ServiceAppointmentDetails';
import { cartLineIsServiceOrderLine } from '../../../services/utils/servicePaymentOptions';
import { findCartVariation } from '../../../products/utils/productVariations';

interface AdminOrderDetailLineRowProps {
  order: AdminOrderDetail;
  line: CartLineItem;
}

function getLineImageUrl(line: CartLineItem): string | undefined {
  const product = line.productData;
  if (!product) {
    return undefined;
  }

  if (
    product.productType === 'Customizable' &&
    product.variations?.length &&
    line.selectedVariations?.length
  ) {
    const match = findCartVariation(product, line.selectedVariations);
    const variationImage = match?.image;
    if (typeof variationImage === 'string' && variationImage) {
      return variationImage;
    }
    if (variationImage && typeof variationImage === 'object' && variationImage.imageUrl) {
      return variationImage.imageUrl;
    }
  }

  return getProductImageUrl(product);
}

export function AdminOrderDetailLineRow({ order, line }: AdminOrderDetailLineRowProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const product = line.productData;
  const imageUrl = getLineImageUrl(line);
  const quantity = line.orderQuantiy ?? 0;
  const cadTotal = adminOrderLineCad(line, order).total;
  const seller = adminOrderLineSeller(line, order);
  const variantLabel =
    formatOrderLineVariantLabel(line) ?? formatLineVariations(line).join(' · ') ?? undefined;
  const sku = product?.sku?.trim();
  const isServiceLine = cartLineIsServiceOrderLine(line);

  return (
    <View style={styles.card}>
      <View style={styles.imageWrap}>
        {imageUrl && !imageFailed ? (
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
      </View>

      <View style={styles.details}>
        <AppText variant="bodyMedium" numberOfLines={2} style={styles.name}>
          {product ? getProductDisplayName(product) : 'Product'}
        </AppText>
        {isServiceLine ? <ServiceAppointmentDetails line={line} viewer="admin" /> : null}
        {!isServiceLine && variantLabel ? (
          <AppText variant="bodySmall" color="textSecondary" numberOfLines={2}>
            {variantLabel}
          </AppText>
        ) : null}
        {sku ? (
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            SKU: {sku}
          </AppText>
        ) : null}
        <AppText variant="bodySmall" color="textSecondary">
          Qty: {quantity || '—'}
        </AppText>
      </View>

      <View style={styles.priceColumn}>
        <AppText variant="bodyMedium" style={styles.price}>
          {seller ? formatCodeMoney(seller.total, seller.currency) : formatCodeMoney(cadTotal)}
        </AppText>
        {seller ? (
          <AppText variant="caption" color="textSecondary" style={styles.cadPrice}>
            {formatCodeMoney(cadTotal)}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  imageWrap: {
    width: 72,
    height: 72,
  },
  image: {
    width: 72,
    height: 72,
    borderRadius: radius.medium,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  imagePlaceholder: {
    width: 72,
    height: 72,
    borderRadius: radius.medium,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  details: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 0,
  },
  name: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  price: {
    color: colors.textPrimary,
    fontWeight: '700',
    textAlign: 'right',
  },
  priceColumn: {
    flexShrink: 0,
    paddingTop: 2,
    maxWidth: 112,
  },
  cadPrice: {
    textAlign: 'right',
  },
});
