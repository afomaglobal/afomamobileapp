import { StyleSheet, View } from 'react-native';

import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import { spacing } from '../../../../design-system';

export interface HomeTextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  max: number;
  placeholder?: string;
  hint?: string | null;
  invalid?: boolean;
  multiline?: boolean;
  disabled?: boolean;
  autoCapitalize?: 'none' | 'sentences';
}

/** Text input with a character count, as on the website's homepage editors. */
export function HomeTextField({
  label,
  value,
  onChange,
  max,
  placeholder,
  hint,
  invalid = false,
  multiline = false,
  disabled = false,
  autoCapitalize = 'sentences',
}: HomeTextFieldProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <AppText variant="label">{label}</AppText>
        <AppText variant="caption" color={value.length >= max ? 'error' : 'textMuted'}>
          {value.length}/{max}
        </AppText>
      </View>
      <AppInput
        tone="surface"
        value={value}
        onChangeText={onChange}
        maxLength={max}
        placeholder={placeholder}
        multiline={multiline}
        numberOfLines={multiline ? 3 : undefined}
        editable={!disabled}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCapitalize !== 'none'}
        error={invalid ? (hint ?? ' ') : undefined}
        style={multiline ? styles.multiline : undefined}
      />
      {hint && !invalid ? (
        <AppText variant="caption" color="textMuted">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: spacing.md,
  },
  multiline: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
});
