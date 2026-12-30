import { Image, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import type { CartLineItem } from '../../../services/types/cart';
import { CartOrderSummary, type CartOrderSummaryProps } from '../../cart/components/CartOrderSummary';
import { getCartLineAttributes } from '../../cart/utils/cartUtils';
import { getProductDisplayName, getProductImageUrl } from '../../products/utils/productDisplay';
import { isServiceAppointmentLine } from '../../services/utils/serviceCartLine';
import { CheckoutSurfaceCard } from './CheckoutSurfaceCard';

interface PaymentOrderSummaryProps extends CartOrderSummaryProps {
  entries: { id: string; line: CartLineItem }[];
  onEditCart: () => void;
}

function Picture({ line }: { line: CartLineItem }) {
  const url = line.productData ? getProductImageUrl(line.productData) : undefined;
  const quantity = line.orderQuantiy ?? 1;
  return (
    <View accessible accessibilityLabel={`${line.productData ? getProductDisplayName(line.productData) : 'Product'}, quantity ${quantity}`}>
      <View style={styles.picture}>
        {url ? <Image source={{ uri: url }} style={styles.image} resizeMode="cover" /> : null}
      </View>
      {quantity > 1 ? (
        <View style={styles.badge}>
          <AppText variant="caption" style={styles.badgeText}>
            {quantity}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

/** What is being bought and for how much. A single product and every booking also have their details. */
export function PaymentOrderSummary({ entries, onEditCart, ...summary }: PaymentOrderSummaryProps) {
  const isDetailed = (line: CartLineItem) => entries.length === 1 || isServiceAppointmentLine(line);
  const pictures = entries.filter(({ line }) => !isDetailed(line));

  return (
    <CheckoutSurfaceCard style={styles.card}>
      <View style={styles.header}>
        <AppText variant="h3">Order Summary</AppText>
        <Pressable accessibilityRole="button" hitSlop={12} onPress={onEditCart}>
          <AppText variant="bodyMedium" color="textLink">
            Edit Cart
          </AppText>
        </Pressable>
      </View>

      {pictures.length > 0 ? (
        <View style={styles.pictures}>
          {pictures.map(({ id, line }) => (
            <Picture key={id} line={line} />
          ))}
          <AppText variant="bodySmall" color="textSecondary">
            {pictures.length} {pictures.length === 1 ? 'item' : 'items'}
          </AppText>
        </View>
      ) : null}

      {entries
        .filter(({ line }) => isDetailed(line))
        .map(({ id, line }) => {
          const attributes = getCartLineAttributes(line);
          return (
            <View key={id} style={styles.detail}>
              <Picture line={line} />
              <View style={styles.copy}>
                <AppText variant="bodyMedium" numberOfLines={2}>
                  {line.productData ? getProductDisplayName(line.productData) : 'Product'}
                </AppText>
                {attributes ? (
                  <AppText variant="bodySmall" color="textSecondary">
                    {attributes}
                  </AppText>
                ) : null}
              </View>
            </View>
          );
        })}

      <CartOrderSummary {...summary} />
    </CheckoutSurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  pictures: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
  },
  picture: {
    width: 56,
    height: 56,
    borderRadius: radius.medium,
    overflow: 'hidden',
    backgroundColor: colors.background,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  badgeText: {
    color: colors.textInverse,
    lineHeight: 16,
  },
  detail: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
});
