import { useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import type { CartLineItem } from '../../../../services/types/cart';
import { ServiceAppointmentDetails } from '../../../services/components/ServiceAppointmentDetails';
import { isServiceAppointmentLine } from '../../../services/utils/serviceCartLine';
import { getProductDisplayName, getProductImageUrl } from '../../../products/utils/productDisplay';
import {
  formatLineVariations,
  getDownloadableProductUrl,
  isDownloadableLine,
} from '../../../orders/utils/orderDisplay';
import { formatOrderLineVariantLabel } from '../../../orders/utils/orderDetailDisplay';
import {
  calculateSellerOrderLineTotal,
  formatSellerOrderMoney,
} from '../utils/sellerOrderPricing';
import type { SellerOrderDetail } from '../types/sellerOrder';
import { isSellerOrderCancelled } from '../utils/sellerOrderMappers';

interface SellerOrderDetailLineRowProps {
  order: SellerOrderDetail;
  line: CartLineItem;
  /** After the meeting link of an online service was sent. */
  onMeetingLinkSent?: () => void;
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
    const selected = line.selectedVariations[0];
    const match = product.variations.find(
      (variation) =>
        (variation as Record<string, unknown>)[selected.attributeName ?? ''] ===
        selected.attributeValue,
    );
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

export function SellerOrderDetailLineRow({ order, line, onMeetingLinkSent }: SellerOrderDetailLineRowProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const product = line.productData;
  const imageUrl = getLineImageUrl(line);
  const quantity = line.orderQuantiy ?? 0;
  const lineTotal = calculateSellerOrderLineTotal(line, order);
  const variantLabel =
    formatOrderLineVariantLabel(line) ?? formatLineVariations(line).join(' · ') ?? undefined;
  const sku = product?.sku?.trim();
  const downloadUrl = getDownloadableProductUrl(line);
  const isDownloadable = isDownloadableLine(line);
  const orderCancelled = isSellerOrderCancelled(order);

  const handleDownload = () => {
    if (downloadUrl && !orderCancelled) {
      void Linking.openURL(downloadUrl);
    }
  };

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
        {isServiceAppointmentLine(line) ? (
          <ServiceAppointmentDetails
            line={line}
            viewer="seller"
            canSendLink={!orderCancelled}
            onMeetingLinkSent={onMeetingLinkSent}
          />
        ) : variantLabel ? (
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
        {isDownloadable && downloadUrl ? (
          <Pressable
            accessibilityRole="button"
            disabled={orderCancelled}
            onPress={handleDownload}
            style={({ pressed }) => [styles.downloadLink, pressed && !orderCancelled && styles.downloadPressed]}
          >
            <AppText variant="caption" style={styles.downloadLabel}>
              Download product file
            </AppText>
          </Pressable>
        ) : null}
      </View>

      <AppText variant="bodyMedium" style={styles.price}>
        {formatSellerOrderMoney(order, lineTotal)}
      </AppText>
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
    flexShrink: 0,
    paddingTop: 2,
    maxWidth: 88,
    textAlign: 'right',
  },
  downloadLink: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
  },
  downloadPressed: {
    opacity: 0.75,
  },
  downloadLabel: {
    color: colors.primary,
    fontWeight: '700',
  },
});
