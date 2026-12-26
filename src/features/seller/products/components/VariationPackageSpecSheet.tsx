import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing, typography } from '../../../../design-system';
import {
  PACKAGE_SPEC_FIELDS,
  packageSpecErrors,
  packageSpecValues,
  type PackageSpecField,
  type PackageSpecValues,
} from '../../../products/utils/variationPackageSpecs';

export interface VariationPackageSpecSheetProps {
  visible: boolean;
  /** e.g. "Size: M · Colour: Red" */
  variationLabel?: string;
  spec?: PackageSpecValues;
  onSave: (spec: PackageSpecValues) => void;
  onClose: () => void;
}

/** A variation's package specifications on its row card; opens the sheet. Looks like a form field. */
export function VariationPackageSpecField({
  summary,
  error,
  onPress,
}: {
  summary: string;
  error?: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.field}>
      <AppText style={styles.fieldLabel}>Package specifications *</AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={summary ? `Package specifications ${summary}. Edit` : 'Add package specifications'}
        onPress={onPress}
        style={({ pressed }) => [styles.fieldBox, error ? styles.fieldBoxError : null, pressed && styles.pressed]}
      >
        <AppText variant="body" color={summary ? 'textPrimary' : 'textLink'}>
          {summary || 'Add Package Specs'}
        </AppText>
      </Pressable>
      {error ? (
        <AppText variant="caption" color="error">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

/** Package weight and dimensions of one variation, in a keyboard-aware bottom sheet. */
export function VariationPackageSpecSheet({
  visible,
  variationLabel,
  spec,
  onSave,
  onClose,
}: VariationPackageSpecSheetProps) {
  const insets = useSafeAreaInsets();
  const [values, setValues] = useState<PackageSpecValues>(packageSpecValues(spec));
  const [errors, setErrors] = useState<Partial<Record<PackageSpecField, string>>>({});

  useEffect(() => {
    if (visible) {
      setValues(packageSpecValues(spec));
      setErrors({});
    }
  }, [visible, spec]);

  if (!visible) {
    return null;
  }

  const save = () => {
    const found = packageSpecErrors(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }
    onSave(values);
  };

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardWrap}
        keyboardVerticalOffset={Platform.OS === 'ios' ? spacing.sm : 0}
      >
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <AppText variant="bodyMedium" style={styles.title}>
                Package Specifications
              </AppText>
              {variationLabel ? (
                <AppText variant="bodySmall" color="textSecondary">
                  {variationLabel}
                </AppText>
              ) : null}
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8}>
              <AppText variant="bodyMedium" color="textLink">
                Close
              </AppText>
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {PACKAGE_SPEC_FIELDS.map(({ key, label }) => (
              <AppInput
                tone="surface"
                key={key}
                label={`${label} *`}
                value={values[key]}
                onChangeText={(text) => {
                  setValues((current) => ({ ...current, [key]: text }));
                  setErrors((current) => ({ ...current, [key]: undefined }));
                }}
                keyboardType="decimal-pad"
                error={errors[key]}
              />
            ))}
          </ScrollView>

          <View style={styles.actions}>
            <AppButton label="Save" onPress={save} fullWidth />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
  },
  keyboardWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: spacing.lg,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerText: { flex: 1, gap: spacing.xs },
  title: { fontWeight: '700', color: colors.textPrimary },
  body: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.md },
  actions: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  field: { gap: spacing.sm },
  fieldLabel: { ...typography.label, color: colors.textPrimary, fontWeight: '700' },
  fieldBox: {
    backgroundColor: colors.inputBackground,
    borderWidth: 1,
    borderColor: colors.fieldOutline,
    borderRadius: radius.medium,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    minHeight: 48,
    justifyContent: 'center',
  },
  fieldBoxError: { borderColor: colors.error, backgroundColor: colors.errorBg },
  pressed: { opacity: 0.7 },
});
