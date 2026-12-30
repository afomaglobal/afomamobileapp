import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import type { ShippingAddress } from '../../checkout/types/shippingAddress';
import type {
  CheckoutShippingOption,
  SellerShippingOptionsGroup,
} from '../../checkout/hooks/useCheckoutShippingRates';
import { getShippingMethodTitle } from '../../checkout/utils/formatShippingOption';
import { formatProductPrice } from '../../products/utils/productDisplay';

interface CartShippingRowsProps {
  isLoading: boolean;
  isRefreshingRates?: boolean;
  error: string | null;
  shippingAddress: ShippingAddress;
  groups: SellerShippingOptionsGroup[];
  selectedOptions: CheckoutShippingOption[];
  currency: string;
  onOpenShippingOptions: () => void;
  onRetry: () => void;
}

/** How each shop's items are sent, one line per shop. "Change" opens the choices. */
export function CartShippingRows({
  isLoading,
  isRefreshingRates = false,
  error,
  shippingAddress,
  groups,
  selectedOptions,
  currency,
  onOpenShippingOptions,
  onRetry,
}: CartShippingRowsProps) {
  const isFetching = isLoading || isRefreshingRates;
  const destination = shippingAddress.city.trim() || shippingAddress.zip.trim();

  return (
    <View style={styles.section}>
      {isFetching ? (
        <View style={styles.row} accessibilityRole="progressbar" accessibilityLabel="Getting shipping prices">
          <ActivityIndicator size="small" color={colors.primary} />
          <AppText variant="bodySmall" color="textSecondary" style={styles.copy}>
            {destination ? `Getting shipping prices for ${destination}…` : 'Getting shipping prices…'}
          </AppText>
        </View>
      ) : null}

      {error && !isFetching ? (
        <View style={styles.row}>
          <AppText variant="bodySmall" color="error" style={styles.copy}>
            {error}
          </AppText>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={onRetry}>
            <AppText variant="bodyMedium" color="textLink">
              Try Again
            </AppText>
          </Pressable>
        </View>
      ) : null}

      {selectedOptions.map(({ id, sellerId, sellerName, option, rate }) => {
        const days = option.transit_time_days;
        const note = [
          selectedOptions.length > 1 ? sellerName : '',
          days ? `Arrives in about ${days} ${days === 1 ? 'day' : 'days'}` : '',
        ]
          .filter(Boolean)
          .join(' · ');
        const hasChoice = (groups.find((group) => group.sellerId === sellerId)?.options.length ?? 0) > 1;

        return (
          <View key={id} style={[styles.row, isFetching && styles.stale]}>
            <Ionicons name="car-outline" size={20} color={colors.primary} />
            <View style={styles.copy}>
              <AppText variant="bodyMedium">{getShippingMethodTitle(option)}</AppText>
              {note ? (
                <AppText variant="bodySmall" color="textSecondary">
                  {note}
                </AppText>
              ) : null}
            </View>
            <View style={styles.price}>
              <AppText variant="bodyMedium">{rate <= 0 ? 'Free' : formatProductPrice(rate, currency)}</AppText>
              {hasChoice && !isFetching ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Change shipping for ${sellerName}`}
                  hitSlop={12}
                  onPress={onOpenShippingOptions}
                >
                  <AppText variant="bodyMedium" color="textLink">
                    Change
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderStrong,
    paddingTop: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  price: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  stale: {
    opacity: 0.5,
  },
});
