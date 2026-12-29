import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import { getAdminProductDisapprovalReasons } from '../../../admin/product-management/api/adminProductManagementApi';
import type { AdminProductDisapprovalReason } from '../../../admin/product-management/types/adminProductOperations';
import { refusalReasons } from '../utils/listingFormRules';

/** Why a product wasn't approved (web RefusedNote). ids: its disapprovalReasons. */
export function ProductRefusedNote({ ids }: { ids: string[] }) {
  const [reasons, setReasons] = useState<AdminProductDisapprovalReason[]>([]);
  useEffect(() => {
    let current = true;
    getAdminProductDisapprovalReasons()
      .then((list) => {
        if (current) {
          setReasons(list);
        }
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, []);

  return (
    <View accessibilityRole="alert" style={styles.note}>
      <AppText variant="bodyMedium" style={styles.title}>
        {"Why it wasn't approved"}
      </AppText>
      {refusalReasons(ids, reasons).map((reason) => (
        <AppText key={reason.id} variant="bodySmall">
          {`${reason.title}: ${reason.description}`}
        </AppText>
      ))}
      <AppText variant="bodySmall">Change it, then submit it for approval again.</AppText>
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
