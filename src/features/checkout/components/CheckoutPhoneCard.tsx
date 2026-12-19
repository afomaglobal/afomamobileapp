import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AppButton } from '../../../components/ui/AppButton';
import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { updateUserPhone } from '../../../services/api/usersApi';
import { updateStoredProfile } from '../../../services/auth/authSession';
import { isUsablePhone } from '../utils/deliveryAddressDisplay';
import { CheckoutSurfaceCard } from './CheckoutSurfaceCard';

interface CheckoutPhoneCardProps {
  userId: string;
  onSaved: (phone: string) => void;
}

/** Asks a signed-in buyer without a phone number for one, and saves it to their account. */
export function CheckoutPhoneCard({ userId, onSaved }: CheckoutPhoneCardProps) {
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    const value = phone.trim();
    if (!isUsablePhone(value)) {
      setError('Enter a valid phone number.');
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
    <CheckoutSurfaceCard style={styles.card}>
      <AppInput
        label="Phone number *"
        value={phone}
        onChangeText={(text) => {
          setPhone(text);
          setError(undefined);
        }}
        placeholder="Phone number with country code"
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        autoCorrect={false}
        editable={!isSaving}
        error={error}
      />
      <AppText variant="bodySmall" color="textSecondary">
        The seller uses it to confirm your order.
      </AppText>
      <AppButton
        label="Save phone number"
        fullWidth
        loading={isSaving}
        onPress={() => void handleSave()}
      />
    </CheckoutSurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
});
