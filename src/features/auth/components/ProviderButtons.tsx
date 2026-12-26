import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import type { ProviderAccount } from '../types';
import { isAppleSignInAvailable, pickAppleAccount } from '../utils/appleSignIn';
import { isGoogleSignInAvailable, pickGoogleAccount } from '../utils/googleSignIn';
import { AppleMark } from './AppleMark';
import { AuthErrorText } from './AuthForm';
import { GoogleMark } from './GoogleMark';

interface ProviderButtonsProps {
  /** Gets the account they picked. The button stays busy until it is done, and shows its error. */
  onAccount: (account: ProviderAccount) => Promise<void>;
  disabled?: boolean;
}

/** "Continue with Apple" and "Continue with Google", with "or" below. Nothing where both are off. */
export function ProviderButtons({ onAccount, disabled = false }: ProviderButtonsProps) {
  const [available] = useState(() => ({ Apple: isAppleSignInAvailable(), Google: isGoogleSignInAvailable() }));
  const [busy, setBusy] = useState<ProviderAccount['provider'] | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!available.Apple && !available.Google) {
    return null;
  }

  const pick = async (provider: ProviderAccount['provider']) => {
    setBusy(provider);
    setError(null);
    try {
      const account = await (provider === 'Apple' ? pickAppleAccount() : pickGoogleAccount());
      if (account) {
        await onAccount(account);
      }
    } catch (err) {
      setError(getErrorMessage(err, `${provider} sign-in didn't work. Please try again.`));
    } finally {
      setBusy(null);
    }
  };

  const isDisabled = disabled || busy !== null;
  const button = (provider: ProviderAccount['provider'], mark: ReactNode) =>
    available[provider] ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Continue with ${provider}`}
        accessibilityState={{ disabled: isDisabled, busy: busy === provider }}
        disabled={isDisabled}
        onPress={() => void pick(provider)}
        style={({ pressed }) => [styles.button, (pressed || isDisabled) && styles.dimmed]}
      >
        {busy === provider ? <ActivityIndicator color={colors.primary} /> : mark}
        <AppText variant="bodyMedium">Continue with {provider}</AppText>
      </Pressable>
    ) : null;

  return (
    <View style={styles.wrap}>
      <View style={styles.buttons}>
        {button('Apple', <AppleMark />)}
        {button('Google', <GoogleMark />)}
      </View>
      <AuthErrorText message={error} />
      <View style={styles.or}>
        <View style={styles.line} />
        <AppText variant="bodySmall" color="textSecondary">
          or
        </AppText>
        <View style={styles.line} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: spacing.lg,
  },
  buttons: {
    gap: spacing.md,
  },
  button: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceWhite,
  },
  dimmed: {
    opacity: 0.7,
  },
  or: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
});
