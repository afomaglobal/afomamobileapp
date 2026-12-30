import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import type { ShippingAddress } from '../types/shippingAddress';

interface DeliverToRowProps {
  address: ShippingAddress;
  isLoading?: boolean;
  /** No complete address yet. */
  missing?: boolean;
  guest?: boolean;
  /** Left out at payment: only the cart can price another address. */
  onChange?: () => void;
}

/** The address the shipping prices are for, on one line. The website's cart and checkout have the same row. */
export function DeliverToRow({ address, isLoading, missing, guest, onChange }: DeliverToRowProps) {
  const place = [address.name, address.streetAddress, address.city, address.state, address.zip, address.country]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(', ');

  let text = place;
  if (isLoading) {
    text = 'Loading your delivery address…';
  } else if (missing) {
    text = guest
      ? "We'll ask for your address when you continue."
      : 'Add your address to see shipping prices.';
  }

  return (
    <View style={styles.row}>
      <Ionicons name="location-outline" size={20} color={colors.primary} />
      <View style={styles.copy}>
        <AppText variant="bodySmall" color="textSecondary">
          Deliver to
        </AppText>
        <AppText variant={isLoading || missing ? 'bodySmall' : 'bodyMedium'}>{text}</AppText>
      </View>
      {isLoading || !onChange || (missing && guest) ? null : missing ? (
        <AppButton label="Add Address" onPress={onChange} />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change delivery address"
          hitSlop={12}
          onPress={onChange}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <AppText variant="bodyMedium" color="textLink">
            Change
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingBottom: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderStrong,
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  pressed: {
    opacity: 0.7,
  },
});
