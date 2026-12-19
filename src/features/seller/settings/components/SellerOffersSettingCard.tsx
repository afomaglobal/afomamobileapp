import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '../../../../components/ui/AppText';
import { colors } from '../../../../design-system';
import { SellerSettingsOptionCard } from './SellerSettingsOptionCard';

export interface SellerOffersSettingCardProps {
  onPress: () => void;
}

export function SellerOffersSettingCard({ onPress }: SellerOffersSettingCardProps) {
  return (
    <SellerSettingsOptionCard
      title="Offers to buyers"
      description="See which products buyers saved or left in their cart, and send those buyers a coupon."
      icon="pricetag-outline"
      accentColor={colors.secondary}
      trailing={
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
        >
          <AppText variant="bodySmall" color="textLink" style={styles.actionLabel}>
            Open
          </AppText>
        </Pressable>
      }
    />
  );
}

const styles = StyleSheet.create({
  actionButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  actionLabel: {
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.9,
  },
});
