import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { isGoogleSignInAvailable, pickGoogleAccount } from '../utils/googleSignIn';
import { AuthErrorText } from './AuthForm';
import { GoogleMark } from './GoogleMark';

interface GoogleSignInButtonProps {
  /** Gets Google's ID token. The button stays busy until it is done, and shows its error. */
  onCredential: (credential: string) => Promise<void>;
  disabled?: boolean;
}

/** "Continue with Google" with "or" below it. Nothing where Google sign-in is off. */
export function GoogleSignInButton({ onCredential, disabled = false }: GoogleSignInButtonProps) {
  const [available] = useState(isGoogleSignInAvailable);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!available) {
    return null;
  }

  const handlePress = async () => {
    setBusy(true);
    setError(null);
    try {
      const credential = await pickGoogleAccount();
      if (credential) {
        await onCredential(credential);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Google sign-in didn't work. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const isDisabled = disabled || busy;
  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Continue with Google"
        accessibilityState={{ disabled: isDisabled, busy }}
        disabled={isDisabled}
        onPress={() => void handlePress()}
        style={({ pressed }) => [styles.button, (pressed || isDisabled) && styles.dimmed]}
      >
        {busy ? <ActivityIndicator color={colors.primary} /> : <GoogleMark />}
        <AppText variant="bodyMedium">Continue with Google</AppText>
      </Pressable>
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
