import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '../../components/ui/AppButton';
import { AppInput } from '../../components/ui/AppInput';
import { AppText } from '../../components/ui/AppText';
import { colors, radius, spacing } from '../../design-system';
import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { MAX_NAME } from './attributeList';

export interface AttributeNameSheetProps {
  visible: boolean;
  /** The name being changed; '' to add a new one. */
  name: string;
  examples: string;
  hint: string;
  saving: boolean;
  error: string;
  onClearError: () => void;
  onClose: () => void;
  onSave: (name: string) => void;
}

/** Add or rename an attribute. It stays above the keyboard. */
export function AttributeNameSheet({
  visible,
  name,
  examples,
  hint,
  saving,
  error,
  onClearError,
  onClose,
  onSave,
}: AttributeNameSheetProps) {
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState(name);
  const keyboardHeight = useKeyboardHeight(visible);

  useEffect(() => {
    if (visible) setValue(name);
  }, [name, visible]);

  const close = () => {
    if (!saving) onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close" />
        <View style={[styles.sheet, { marginBottom: keyboardHeight, paddingBottom: insets.bottom + spacing.lg }]}>
          <AppText variant="h3">{name ? 'Rename Attribute' : 'Add Attribute'}</AppText>
          <AppText variant="bodySmall" color="textSecondary">
            {hint}
          </AppText>
          <AppInput
            value={value}
            tone="surface"
            onChangeText={(text) => {
              setValue(text);
              onClearError();
            }}
            onSubmitEditing={() => onSave(value)}
            returnKeyType="done"
            accessibilityLabel="Attribute name"
            placeholder={`e.g. ${examples}`}
            maxLength={MAX_NAME + 10}
            editable={!saving}
            error={error || undefined}
            autoFocus
          />
          <AppButton label={name ? 'Save' : 'Add'} fullWidth loading={saving} onPress={() => onSave(value)} />
          <AppButton label="Cancel" variant="ghost" fullWidth disabled={saving} onPress={close} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(23, 37, 84, 0.45)' },
  sheet: {
    gap: spacing.md,
    padding: spacing.lg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.background,
  },
});
