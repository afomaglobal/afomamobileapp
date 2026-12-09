import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import { getErrorMessage } from '../../../../services/api/errors';
import { getAdminProductDisapprovalReasons } from '../api/adminProductManagementApi';
import type { AdminProductDisapprovalReason } from '../types/adminProductOperations';

const SHEET_HEIGHT_RATIO = 0.86;

/** Loaded once per app session; the list only changes with a backend deploy. */
let cachedReasons: AdminProductDisapprovalReason[] | null = null;

export interface AdminDisapproveReasonsSheetProps {
  visible: boolean;
  productName?: string;
  busy?: boolean;
  onClose: () => void;
  /** Called with the selected reason ids. */
  onConfirm: (reasonIds: string[]) => void;
}

/**
 * Asks the admin why a product is being disapproved. The admin ticks one or more reasons;
 * the seller gets them in the disapproval email.
 */
export function AdminDisapproveReasonsSheet({
  visible,
  productName,
  busy = false,
  onClose,
  onConfirm,
}: AdminDisapproveReasonsSheetProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [reasons, setReasons] = useState<AdminProductDisapprovalReason[]>(cachedReasons ?? []);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (!visible) {
      return;
    }
    setSelected([]);
    if (cachedReasons?.length) {
      setReasons(cachedReasons);
      return;
    }
    let cancelled = false;
    setLoadError(null);
    getAdminProductDisapprovalReasons()
      .then((list) => {
        cachedReasons = list;
        if (!cancelled) setReasons(list);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(getErrorMessage(err, 'Could not load the reasons.'));
      });
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const sheetHeight = useMemo(() => height * SHEET_HEIGHT_RATIO, [height]);
  const close = busy ? () => undefined : onClose;

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const name = productName?.trim();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={close} accessibilityRole="button" />
        <View
          style={[styles.sheet, { height: sheetHeight, paddingBottom: insets.bottom + spacing.lg }]}
        >
          <View style={styles.handle} />
          <AppText variant="h3" style={styles.title}>
            Disapprove product
          </AppText>
          <AppText variant="bodySmall" color="textSecondary" style={styles.subtitle}>
            {name ? `Select why "${name}" is being disapproved.` : 'Select why this product is being disapproved.'}{' '}
            The seller gets these reasons in the disapproval email.
          </AppText>

          {loadError ? (
            <View style={styles.centered}>
              <AppText variant="bodySmall" style={styles.errorText}>
                {loadError}
              </AppText>
            </View>
          ) : !reasons.length ? (
            <View style={styles.centered}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : (
            <ScrollView style={styles.options} showsVerticalScrollIndicator={false}>
              {reasons.map((reason) => {
                const checked = selected.includes(reason.id);
                return (
                  <Pressable
                    key={reason.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked, disabled: busy }}
                    disabled={busy}
                    onPress={() => toggle(reason.id)}
                    style={({ pressed }) => [
                      styles.reasonRow,
                      checked && styles.reasonRowChecked,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                      {checked ? <Ionicons name="checkmark" size={14} color={colors.textInverse} /> : null}
                    </View>
                    <View style={styles.reasonText}>
                      <AppText variant="bodyMedium">{reason.title}</AppText>
                      <AppText variant="bodySmall" color="textSecondary">
                        {reason.description}
                      </AppText>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          <AppText variant="caption" style={styles.count}>
            {selected.length
              ? `${selected.length} reason${selected.length === 1 ? '' : 's'} selected`
              : 'Select at least one reason'}
          </AppText>
          <View style={styles.actions}>
            <View style={styles.actionItem}>
              <AppButton label="Cancel" variant="outline" onPress={close} disabled={busy} />
            </View>
            <View style={styles.actionItem}>
              <AppButton
                label="Disapprove"
                loading={busy}
                disabled={!selected.length}
                onPress={() =>
                  onConfirm(reasons.filter((r) => selected.includes(r.id)).map((r) => r.id))
                }
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.lg,
  },
  title: {
    marginBottom: spacing.xs,
  },
  subtitle: {
    marginBottom: spacing.md,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    color: colors.error,
    textAlign: 'center',
  },
  options: {
    flex: 1,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: 'transparent',
    marginBottom: spacing.xs,
  },
  reasonRowChecked: {
    backgroundColor: colors.errorBg,
    borderColor: colors.errorBorder,
  },
  pressed: {
    opacity: 0.85,
  },
  checkbox: {
    width: 20,
    height: 20,
    marginTop: 2,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.error,
    borderColor: colors.error,
  },
  reasonText: {
    flex: 1,
    gap: 2,
  },
  count: {
    marginTop: spacing.md,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  actionItem: {
    flex: 1,
  },
});
