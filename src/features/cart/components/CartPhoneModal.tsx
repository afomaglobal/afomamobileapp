import { PhoneField } from '../../../components/forms/PhoneField';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { colors, radius, shadows, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { updateUserPhone } from '../../../services/api/usersApi';
import { updateStoredProfile } from '../../../services/auth/authSession';
import { completePhone, PHONE_ERROR } from '../../../utils/phoneNumber';

interface CartPhoneModalProps {
  userId: string;
  country?: string;
  onSaved: (phone: string) => void;
  onClose: () => void;
}

/** Asks a signed-in buyer without a phone number for one, and saves it to their account. */
export function CartPhoneModal({ userId, country, onSaved, onClose }: CartPhoneModalProps) {
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);

  const handleClose = () => {
    if (!isSaving) {
      onClose();
    }
  };

  const handleSave = async () => {
    const value = completePhone(phone);
    if (!value) {
      setError(PHONE_ERROR);
      return;
    }

    setIsSaving(true);
    try {
      await updateUserPhone(userId, value);
      await updateStoredProfile({ phone: value, moNumber: value });
      onSaved(value);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save your phone number'));
      setIsSaving(false);
    }
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={handleClose}
      statusBarTranslucent
      presentationStyle="overFullScreen"
    >
      <KeyboardAvoidingView behavior="padding" style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={StyleSheet.absoluteFill}
          onPress={handleClose}
        />
        <View style={styles.card} accessibilityViewIsModal>
          <AppText variant="h3" style={styles.title}>
            Add your phone number
          </AppText>
          <PhoneField
            label="Phone number *"
            value={phone}
            onChange={(next) => {
              setPhone(next);
              setError(undefined);
            }}
            country={country}
            autoFocus
            disabled={isSaving}
            error={error}
          />
          <AppText variant="bodySmall" color="textSecondary">
            The seller uses it to confirm your order.
          </AppText>
          <AppButton label="Save" fullWidth loading={isSaving} onPress={() => void handleSave()} />
          <AppButton
            label="Cancel"
            variant="outline"
            fullWidth
            disabled={isSaving}
            onPress={handleClose}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.overlay,
  },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.large,
    backgroundColor: colors.surface,
    ...shadows.floating,
  },
  title: {
    textAlign: 'center',
  },
});
