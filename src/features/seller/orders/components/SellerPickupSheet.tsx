import { PhoneField } from '../../../../components/forms/PhoneField';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, shadows, spacing } from '../../../../design-system';
import { ButtonRow, OrderButton } from '../../../orders/components/OrderCards';
import type { SellerPickupFormValues } from '../types/sellerOrderShipping';

export interface SellerPickupSheetProps {
  visible: boolean;
  values: SellerPickupFormValues;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onChange: (values: SellerPickupFormValues) => void;
  onSubmit: () => void;
}

const SHEET_HEIGHT_RATIO = 0.9;

export function SellerPickupSheet({
  visible,
  values,
  isSubmitting,
  error,
  onClose,
  onChange,
  onSubmit,
}: SellerPickupSheetProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const sheetMaxHeight = Math.round(windowHeight * SHEET_HEIGHT_RATIO);
  const [draft, setDraft] = useState(values);

  useEffect(() => {
    if (visible) {
      setDraft(values);
    }
  }, [values, visible]);

  const updateField = <K extends keyof SellerPickupFormValues>(key: K, value: SellerPickupFormValues[K]) => {
    const next = { ...draft, [key]: value };
    setDraft(next);
    onChange(next);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardWrap}
      >
        <View
          style={[
            styles.sheet,
            shadows.modal,
            { maxHeight: sheetMaxHeight, paddingBottom: insets.bottom + spacing.lg },
          ]}
        >
          <View style={styles.handle} />
          <AppText variant="h3" style={styles.title}>
            Schedule Pickup
          </AppText>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <AppInput
              label="Pickup date"
              value={draft.pickupDate}
              onChangeText={(text) => updateField('pickupDate', text)}
              placeholder="YYYY-MM-DD"
            />
            <AppInput
              label="Ready from"
              value={draft.readyFrom}
              onChangeText={(text) => updateField('readyFrom', text)}
              placeholder="HH:MM"
            />
            <AppInput
              label="Ready until"
              value={draft.readyUntil}
              onChangeText={(text) => updateField('readyUntil', text)}
              placeholder="HH:MM"
            />
            <AppInput
              label="Contact name"
              value={draft.contactName}
              onChangeText={(text) => updateField('contactName', text)}
            />
            <PhoneField
              label="Phone"
              value={draft.contactPhone}
              onChange={(phone) => updateField('contactPhone', phone)}
            />

            {error ? (
              <AppText variant="caption" color="error">
                {error}
              </AppText>
            ) : null}
          </ScrollView>

          <View style={styles.actions}>
            <ButtonRow>
              <OrderButton label="Close" disabled={isSubmitting} onPress={onClose} />
              <OrderButton label="Schedule Pickup" kind="main" loading={isSubmitting} onPress={onSubmit} />
            </ButtonRow>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  keyboardWrap: {
    flex: 1,
    justifyContent: 'flex-end',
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
    width: 44,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    marginBottom: spacing.md,
  },
  title: {
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  scroll: {
    maxHeight: 420,
  },
  scrollContent: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  actions: {
    marginTop: spacing.md,
  },
});
