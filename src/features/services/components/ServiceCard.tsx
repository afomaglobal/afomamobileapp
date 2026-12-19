import { Image, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, shadows, spacing } from '../../../design-system';
import type { Product } from '../../../services/types/product';
import { isFixedDateService, isOnlineService, serviceLengthLabel } from '../utils/serviceTypes';
import { getProductDisplayName, getProductImageUrl } from '../../products/utils/productDisplay';
import { usePricing } from '../../../app/providers/PricingProvider';
import {
  formatServicePriceLabel,
  getServiceDisplayPricing,
} from '../utils/serviceDisplayPricing';

export interface ServiceCardProps {
  service: Product;
  onPress: () => void;
}

export function ServiceCard({ service, onPress }: ServiceCardProps) {
  const { userInfo } = usePricing();
  const pricing = getServiceDisplayPricing(service, userInfo);
  const imageUrl = getProductImageUrl(service);
  const howItIsBooked = [
    serviceLengthLabel(service, { short: true }),
    isOnlineService(service) ? 'Online' : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.imageWrap}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={styles.imagePlaceholder} />
        )}
      </View>
      <View style={styles.body}>
        <AppText variant="bodyMedium" numberOfLines={2}>
          {getProductDisplayName(service)}
        </AppText>
        <AppText variant="bodySmall" color="textMuted" numberOfLines={1}>
          {service.seller?.storeTitle || 'Independent provider'}
        </AppText>
        <AppText variant="bodyMedium" style={[styles.price, pricing.compareAtPrice ? styles.onSale : null]}>
          {formatServicePriceLabel(pricing.currencyLabel, pricing.displayPrice, {
            prefix: pricing.pricePrefix,
            suffix: pricing.priceSuffix,
          })}
        </AppText>
        {pricing.compareAtPrice ? (
          <View style={styles.saleRow}>
            <AppText variant="caption" style={styles.compareAt}>
              {formatServicePriceLabel(pricing.currencyLabel, pricing.compareAtPrice)}
            </AppText>
            <AppText variant="caption" style={styles.percentOff}>
              -{Math.round(pricing.discountPercent ?? 0)}%
            </AppText>
          </View>
        ) : null}
        {howItIsBooked ? (
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {howItIsBooked}
          </AppText>
        ) : null}
        <AppText variant="caption" color="textLink">
          {isFixedDateService(service) ? 'Book your seat' : 'Book appointment'}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
    ...shadows.card,
  },
  pressed: {
    opacity: 0.92,
  },
  imageWrap: {
    width: 96,
    height: 96,
    borderRadius: radius.medium,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    flex: 1,
    backgroundColor: colors.border,
  },
  body: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.xs,
  },
  onSale: {
    color: colors.priceSale,
  },
  price: {
    marginTop: spacing.xs,
  },
  saleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.xs,
  },
  compareAt: {
    color: colors.priceStrike,
    textDecorationLine: 'line-through',
  },
  percentOff: {
    color: colors.priceSale,
    fontWeight: '700',
  },
});
