import { StyleSheet, View } from 'react-native';

import { AppButton } from '../../../../../components/ui/AppButton';
import { colors, spacing } from '../../../../../design-system';

export interface SellerCouponDetailOperationsCardProps {
  isDeleting: boolean;
  /** Missing when the coupon doesn't work any more. */
  onSharePress?: () => void;
  onEditPress: () => void;
  onDeletePress: () => void;
}

export function SellerCouponDetailOperationsCard({
  isDeleting,
  onSharePress,
  onEditPress,
  onDeletePress,
}: SellerCouponDetailOperationsCardProps) {
  return (
    <View style={styles.actions}>
      {onSharePress ? <AppButton label="Share Link" onPress={onSharePress} disabled={isDeleting} fullWidth /> : null}
      <AppButton label="Edit" variant={onSharePress ? 'outline' : 'primary'} onPress={onEditPress} disabled={isDeleting} fullWidth />
      <AppButton
        label={isDeleting ? 'Deleting…' : 'Delete'}
        variant="outline"
        loading={isDeleting}
        disabled={isDeleting}
        onPress={onDeletePress}
        fullWidth
        labelStyle={styles.deleteLabel}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  deleteLabel: {
    color: colors.error,
  },
});
