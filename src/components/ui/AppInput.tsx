import {
  StyleSheet,
  View,
  type TextInputProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, radius, spacing, typography } from '../../design-system';
import { Text, TextInput } from './nativeText';
import { useFieldFocus } from './useFieldFocus';

export interface AppInputProps extends TextInputProps {
  label?: string;
  error?: string;
  tone?: 'default' | 'surface';
  containerStyle?: StyleProp<ViewStyle>;
}

export function AppInput({
  label,
  error,
  tone = 'default',
  containerStyle,
  style,
  editable = true,
  onFocus,
  onBlur,
  ...inputProps
}: AppInputProps) {
  const { focused, focusProps } = useFieldFocus(onFocus, onBlur);
  const hasError = Boolean(error);
  const isSurfaceTone = tone === 'surface';

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? <Text style={[styles.label, isSurfaceTone && styles.labelSurface]}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.textSubtle}
        editable={editable}
        style={[
          styles.input,
          isSurfaceTone && styles.inputSurface,
          focused && styles.inputFocused,
          hasError && styles.inputError,
          !editable && styles.inputDisabled,
          style,
        ]}
        {...focusProps}
        {...inputProps}
      />
      {hasError ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  label: {
    ...typography.label,
  },
  labelSurface: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  input: {
    ...typography.body,
    color: colors.textPrimary,
    backgroundColor: colors.inputBackground,
    borderWidth: 1,
    borderColor: colors.fieldOutline,
    borderRadius: radius.medium,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    minHeight: 48,
  },
  inputSurface: {
    backgroundColor: colors.inputBackground,
    borderColor: colors.fieldOutline,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  inputFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.inputActive,
  },
  inputError: {
    borderColor: colors.error,
    backgroundColor: colors.errorBg,
  },
  inputDisabled: {
    backgroundColor: colors.inputLocked,
    color: colors.disabledText,
  },
  errorText: {
    ...typography.caption,
    color: colors.error,
  },
});

