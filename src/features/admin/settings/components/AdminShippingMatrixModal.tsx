import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import { useKeyboardHeight } from '../../../../hooks/useKeyboardHeight';
import type { AdminShippingMatrixMap, AdminShippingTierDraft } from '../types/adminShippingConfig';

export interface AdminShippingMatrixModalProps {
  /** The tier it ships from; null when closed. */
  originTierName: string | null;
  tiers: AdminShippingTierDraft[];
  matrix: AdminShippingMatrixMap;
  onDismiss: () => void;
  onSave: (fromTier: string, values: Record<string, string>) => void;
}

/** The surcharges from one tier to each tier. It stays above the keyboard. */
export function AdminShippingMatrixModal({ originTierName, tiers, matrix, onDismiss, onSave }: AdminShippingMatrixModalProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const keyboardHeight = useKeyboardHeight(originTierName != null);
  const [values, setValues] = useState<Record<string, string>>({});

  useEffect(() => {
    if (originTierName) setValues({ ...matrix[originTierName] });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it opens
  }, [originTierName]);

  if (!originTierName) {
    return null;
  }

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onDismiss}>
      <View style={styles.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" style={styles.backdrop} onPress={onDismiss} />
        <View
          style={[
            styles.sheet,
            {
              maxHeight: Math.round((windowHeight - keyboardHeight) * 0.88),
              marginBottom: keyboardHeight,
              paddingBottom: keyboardHeight ? spacing.md : insets.bottom + spacing.lg,
            },
          ]}
        >
          <AppText variant="h3">{`Surcharges from ${originTierName}`}</AppText>
          <AppText variant="bodySmall" color="textSecondary">
            In CAD, for each tier it ships to. Leave empty for no surcharge.
          </AppText>

          <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
            {tiers.map(({ tierName }, index) => (
              <View key={tierName} style={[styles.row, index > 0 && styles.line]}>
                <AppText style={styles.name}>{`To ${tierName}`}</AppText>
                <AppInput
                  accessibilityLabel={`Surcharge to ${tierName} in CAD`}
                  tone="surface"
                  placeholder="0"
                  value={Number(values[tierName]) === 0 ? '' : values[tierName] ?? ''}
                  // Some phones have a comma on this keyboard.
                  onChangeText={(text) => setValues((old) => ({ ...old, [tierName]: text.replace(',', '.') }))}
                  keyboardType="decimal-pad"
                  containerStyle={styles.amount}
                  style={styles.amountText}
                />
              </View>
            ))}
          </ScrollView>

          <AppButton
            label="Update"
            fullWidth
            onPress={() => {
              onSave(originTierName, values);
              onDismiss();
            }}
          />
          <AppButton label="Cancel" variant="ghost" fullWidth onPress={onDismiss} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.overlay },
  sheet: {
    gap: spacing.md,
    padding: spacing.lg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.background,
  },
  scroll: { flexShrink: 1, flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  line: { borderTopWidth: 1, borderTopColor: colors.border },
  name: { flex: 1 },
  amount: { width: 120, marginBottom: 0 },
  amountText: { textAlign: 'right' },
});
