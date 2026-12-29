import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { getAdminProductDisapprovalReasons } from '../../admin/product-management/api/adminProductManagementApi';
import type { AdminProductDisapprovalReason } from '../../admin/product-management/types/adminProductOperations';

/** Why a service wasn't approved (web `RefusedNote`). ids: its disapprovalReasons. */
export function ServiceRefusedNote({ ids }: { ids: string[] }) {
  const [reasons, setReasons] = useState<AdminProductDisapprovalReason[]>([]);
  useEffect(() => {
    let current = true;
    getAdminProductDisapprovalReasons()
      .then((list) => current && setReasons(list))
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, []);
  const shown = ids
    .map((id) => reasons.find((reason) => reason.id === id))
    .filter((reason): reason is AdminProductDisapprovalReason => Boolean(reason));

  return (
    <View accessibilityRole="alert" style={styles.note}>
      <AppText variant="bodyMedium" style={styles.title}>
        {'Why it wasn\'t approved'}
      </AppText>
      {shown.map((reason) => (
        <AppText key={reason.id} variant="bodySmall">
          {`${reason.title}: ${reason.description}`}
        </AppText>
      ))}
      <AppText variant="bodySmall">Change it, then submit it again.</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.error,
    backgroundColor: colors.errorBg,
  },
  title: {
    fontWeight: '700',
  },
});
