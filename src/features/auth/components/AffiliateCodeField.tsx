import { StyleSheet, View } from 'react-native';

import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { spacing } from '../../../design-system';

interface AffiliateCodeFieldProps {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  /** Whose code it is, once known. */
  invitedBy?: string;
  disabled?: boolean;
}

/** New sellers: the code of the affiliate who invited them (they earn on the shop's subscription). */
export function AffiliateCodeField({ value, onChange, onBlur, error, invitedBy, disabled = false }: AffiliateCodeFieldProps) {
  return (
    <View style={styles.container}>
      <AppInput
        label="Affiliate code (optional)"
        value={value}
        onChangeText={(next) => onChange(next.toUpperCase())}
        onBlur={onBlur}
        error={error}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        maxLength={20}
        editable={!disabled}
      />
      {error ? null : (
        <AppText variant="bodySmall" color="textSecondary" accessibilityLiveRegion="polite">
          {invitedBy ? `Invited by ${invitedBy}` : 'If an AFOMA affiliate invited you, enter their code.'}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
});
