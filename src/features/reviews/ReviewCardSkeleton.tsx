import { StyleSheet, View } from 'react-native';

import { Skeleton } from '../../components/ecommerce';
import { colors, radius, spacing } from '../../design-system';

export function ReviewCardSkeleton() {
  return (
    <View style={styles.card}>
      <Skeleton variant="text" width="55%" height={16} />
      <Skeleton variant="text" width="35%" height={14} />
      <Skeleton variant="text" width="85%" height={12} />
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
