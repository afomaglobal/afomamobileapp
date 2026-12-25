import { StyleSheet, View } from 'react-native';

import { Skeleton } from '../../components/ecommerce';
import { colors, radius, spacing } from '../../design-system';

export function CouponCardSkeleton() {
  return (
    <View style={styles.card}>
      <Skeleton variant="text" width="45%" height={16} />
      <Skeleton variant="text" width="65%" height={14} />
      <Skeleton variant="text" width="75%" height={12} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.borderForm,
    backgroundColor: colors.surface,
  },
});
