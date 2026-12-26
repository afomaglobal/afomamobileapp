/** The phone field of every form: [+code ▾ | number]. Mobile counterpart of web `components/PhoneField.jsx`. */
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type TextInputProps } from 'react-native';

import { colors, radius, spacing, typography } from '../../design-system';
import {
  followCountry,
  phoneCodeLabel,
  phoneCodeOptions,
  phoneFieldState,
  phoneValue,
  tidyPhone,
  typePhone,
  type PhoneFieldState,
} from '../../utils/phoneNumber';
import { AppText } from '../ui/AppText';
import { Text, TextInput } from '../ui/nativeText';
import { SelectOptionsSheet } from './SelectOptionsSheet';

/** What a parent needs to show the code list itself, when this field is inside its own modal. */
export interface PhoneCodePicker {
  value: string;
  onSelect: (iso2: string) => void;
}

export interface PhoneFieldProps {
  label: string;
  /** The number, however it was saved. */
  value: string;
  /** Gets the full number ("+2348031234567") however it is typed, or "" when empty. */
  onChange: (phone: string) => void;
  /** The form's country (code or name). The code follows it until the number is complete or a code is picked. */
  country?: string | null;
  error?: string;
  disabled?: boolean;
  tone?: 'default' | 'surface';
  autoFocus?: boolean;
  onFocus?: TextInputProps['onFocus'];
  onOpenCodePicker?: (picker: PhoneCodePicker) => void;
}

export function PhoneField({
  label,
  value,
  onChange,
  country,
  error,
  disabled = false,
  tone = 'default',
  autoFocus,
  onFocus,
  onOpenCodePicker,
}: PhoneFieldProps) {
  const [state, setState] = useState(() => phoneFieldState(value, country));
  const [pickerOpen, setPickerOpen] = useState(false);
  const sent = useRef(value);
  const codePicked = useRef(false);
  const formCountry = useRef(country);

  const update = (next: PhoneFieldState) => {
    setState(next);
    sent.current = phoneValue(next);
    onChange(sent.current);
  };

  // A number that arrives later, e.g. from the account.
  useEffect(() => {
    if (value === sent.current) return;
    sent.current = value;
    codePicked.current = false;
    setState(phoneFieldState(value, country));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    if (formCountry.current === country) return;
    formCountry.current = country;
    if (codePicked.current) return;
    const next = followCountry(state, country);
    if (next.iso2 === state.iso2) return;
    if (next.typed) update(next);
    else setState(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country]);

  const pickCode = (iso2: string) => {
    codePicked.current = true;
    if (state.typed) update({ ...state, iso2 });
    else setState({ ...state, iso2 });
  };

  const [focused, setFocused] = useState(false);

  const openPicker = () => {
    if (onOpenCodePicker) onOpenCodePicker({ value: state.iso2, onSelect: pickCode });
    else setPickerOpen(true);
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.label, tone === 'surface' && styles.labelSurface]}>{label}</Text>
      <View style={[styles.box, focused && styles.boxFocused, disabled && styles.boxDisabled, error ? styles.boxError : null]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Country code ${phoneCodeLabel(state.iso2)}`}
          disabled={disabled}
          onPress={openPicker}
          style={({ pressed }) => [styles.code, pressed && styles.pressed]}
        >
          <AppText variant="bodyMedium">{phoneCodeLabel(state.iso2)}</AppText>
          <AppText variant="bodyMedium" color="textMuted">
            ▾
          </AppText>
        </Pressable>
        <TextInput
          accessibilityLabel={label}
          value={state.typed}
          onChangeText={(text) => update(typePhone(text, state.iso2))}
          onBlur={() => {
            setFocused(false);
            setState(tidyPhone);
          }}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          placeholder="Phone number"
          placeholderTextColor={colors.textSubtle}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          autoCorrect={false}
          autoFocus={autoFocus}
          editable={!disabled}
          style={[styles.input, disabled && styles.inputDisabled]}
        />
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      {onOpenCodePicker ? null : (
        <SelectOptionsSheet
          visible={pickerOpen}
          title="Country code"
          options={phoneCodeOptions()}
          value={state.iso2}
          onSelect={pickCode}
          onClose={() => setPickerOpen(false)}
          searchable
          searchPlaceholder="Search countries"
        />
      )}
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
  box: {
    flexDirection: 'row',
    minHeight: 48,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.fieldOutline,
    borderRadius: radius.medium,
    backgroundColor: colors.inputBackground,
  },
  boxFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.inputActive,
  },
  boxDisabled: {
    backgroundColor: colors.inputLocked,
  },
  boxError: {
    borderColor: colors.error,
    backgroundColor: colors.errorBg,
  },
  code: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRightWidth: 1,
    borderRightColor: colors.fieldOutline,
  },
  pressed: {
    opacity: 0.7,
  },
  input: {
    ...typography.body,
    flex: 1,
    minWidth: 0,
    color: colors.textPrimary,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
  },
  inputDisabled: {
    color: colors.disabledText,
  },
  errorText: {
    ...typography.caption,
    color: colors.error,
  },
});
