import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { OTP_LENGTH } from '../../../constants/auth';
import { colors } from '../../../design-system';
import { sanitizeOtpInput } from '../utils/otp';
import { Text, TextInput } from '../../../components/ui/nativeText';
import { CodeBoxes } from './SignInMotion';

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  onComplete: (value: string) => void;
  error?: boolean;
  disabled?: boolean;
  /** The code is being checked: the boxes keep turning. */
  checking?: boolean;
  /** The code was right: the boxes become a tick. */
  verified?: boolean;
  autoFocus?: boolean;
}

/** One real field, so pasting and the phone's code suggestion fill it whole, over the drawn boxes. */
export function OtpInput({
  value,
  onChange,
  onComplete,
  error = false,
  disabled = false,
  checking = false,
  verified = false,
  autoFocus = false,
}: OtpInputProps) {
  const inputRef = useRef<TextInput | null>(null);
  const [focused, setFocused] = useState(autoFocus);
  const locked = disabled || checking || verified;

  // The field is locked while the code is checked, which closes the keyboard: open it again after a wrong code.
  useEffect(() => {
    if (error && !locked) {
      inputRef.current?.focus();
    }
  }, [error, locked]);

  return (
    <View>
      <CodeBoxes code={value} focused={focused} error={error} checking={checking} verified={verified} />
      <TextInput
        ref={inputRef}
        style={styles.input}
        value={value}
        onChangeText={(text) => {
          const code = sanitizeOtpInput(text);
          if (code === value) {
            return;
          }
          onChange(code);
          if (code.length === OTP_LENGTH) {
            onComplete(code);
          }
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel="6-digit code"
        keyboardType="number-pad"
        editable={!locked}
        autoFocus={autoFocus}
        caretHidden
        selectionColor="transparent"
        underlineColorAndroid="transparent"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
      />
    </View>
  );
}

interface AuthButtonProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
}

export function AuthButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
}: AuthButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        variant === 'secondary' ? styles.buttonSecondary : styles.buttonPrimary,
        isDisabled ? styles.buttonDisabled : null,
        pressed && !isDisabled ? styles.buttonPressed : null,
      ]}
    >
      <Text style={[styles.buttonText, variant === 'secondary' ? styles.buttonTextSecondary : null]}>
        {loading ? 'Please wait...' : label}
      </Text>
    </Pressable>
  );
}

export function AuthErrorText({ message }: { message?: string | null }) {
  if (!message) {
    return null;
  }

  return <Text style={styles.errorText}>{message}</Text>;
}

const styles = StyleSheet.create({
  input: {
    ...StyleSheet.absoluteFillObject,
    padding: 0,
    textAlign: 'center',
    fontSize: 24,
    color: 'transparent',
    backgroundColor: 'transparent',
  },
  button: {
    borderRadius: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  buttonPrimary: {
    backgroundColor: colors.primary,
  },
  buttonSecondary: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonText: {
    color: colors.surfaceWhite,
    fontSize: 16,
    fontWeight: '600',
  },
  buttonTextSecondary: {
    color: colors.primary,
  },
  errorText: {
    color: colors.error,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
  },
});
