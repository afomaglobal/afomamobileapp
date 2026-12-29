import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { PressableScale } from '../../../components/motion';
import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { wasPasskeyUsed } from '../../../services/storage/passkeyStorage';
import type { ProviderAccount } from '../types';
import { isAppleSignInAvailable, pickAppleAccount } from '../utils/appleSignIn';
import { isGoogleSignInAvailable, pickGoogleAccount } from '../utils/googleSignIn';
import { NO_PASSKEY_HINT } from '../utils/passkeyProblem';
import { arePasskeysAvailable } from '../utils/passkeys';
import { AppleMark } from './AppleMark';
import { AuthErrorText } from './AuthForm';
import { GoogleMark } from './GoogleMark';
import { PopIn } from './SignInMotion';

interface ProviderButtonsProps {
  /** Gets the account they picked. The button stays busy until it is done, and shows its error. */
  onAccount: (account: ProviderAccount) => Promise<void>;
  /**
   * Signs in with a passkey. The same goes for it, and false (none picked) shows NO_PASSKEY_HINT.
   * Without it (sign-up) there is no such button.
   */
  onPasskey?: () => Promise<boolean | void>;
  /** Between these buttons and the form below. */
  or?: string;
  disabled?: boolean;
}

type Way = ProviderAccount['provider'] | 'Passkey';
const LABEL: Partial<Record<Way, string>> = { Passkey: 'Sign in with a passkey: fingerprint, face or screen lock' };

/** "Continue with" and a square for each way, with `or` below. Nothing where all are off. */
export function ProviderButtons({ onAccount, onPasskey, or = 'or', disabled = false }: ProviderButtonsProps) {
  const [providers] = useState(() => ({ Apple: isAppleSignInAvailable(), Google: isGoogleSignInAvailable() }));
  // Only where one was added or used: to anyone else the button can only say there is none.
  const [hasPasskey, setHasPasskey] = useState(false);
  const wanted = Boolean(onPasskey);
  useEffect(() => {
    if (wanted && arePasskeysAvailable()) {
      void wasPasskeyUsed().then(setHasPasskey);
    }
  }, [wanted]);
  const available = { ...providers, Passkey: hasPasskey };
  const [busy, setBusy] = useState<Way | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  if (!available.Apple && !available.Google && !available.Passkey) {
    return null;
  }

  const pick = async (provider: Way) => {
    setBusy(provider);
    setError(null);
    setHint(null);
    try {
      if (provider === 'Passkey') {
        if ((await onPasskey?.()) === false) {
          setHint(NO_PASSKEY_HINT);
        }
        return;
      }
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
  const button = (provider: Way, mark: ReactNode, second = false) =>
    available[provider] ? (
      <PopIn second={second}>
        <PressableScale
          scaleTo={0.92}
          hitSlop={spacing.sm}
          accessibilityRole="button"
          accessibilityLabel={LABEL[provider] ?? `Continue with ${provider}`}
          accessibilityState={{ disabled: isDisabled, busy: busy === provider }}
          disabled={isDisabled}
          onPress={() => void pick(provider)}
          style={[styles.button, isDisabled && styles.dimmed]}
        >
          <View style={styles.tile}>{busy === provider ? <ActivityIndicator color={colors.primary} /> : mark}</View>
          <AppText variant="bodySmall" color="textSecondary">
            {provider}
          </AppText>
        </PressableScale>
      </PopIn>
    ) : null;

  return (
    <View style={styles.wrap}>
      <AppText variant="bodySmall" color="textSecondary" style={styles.with}>
        Continue with
      </AppText>
      <View style={styles.buttons}>
        {button('Apple', <AppleMark size={32} />)}
        {button('Google', <GoogleMark size={30} />, available.Apple)}
        {button('Passkey', <Ionicons name="finger-print" size={32} color={colors.primary} />, available.Apple || available.Google)}
      </View>
      <AuthErrorText message={error} />
      {hint ? (
        <AppText variant="bodySmall" color="textSecondary" style={styles.hint}>
          {hint}
        </AppText>
      ) : null}
      <View style={styles.or}>
        <View style={styles.line} />
        <AppText variant="bodySmall" color="textSecondary">
          {or}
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
  with: {
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.xxl,
  },
  button: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  tile: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.borderForm,
    backgroundColor: colors.surfaceWhite,
  },
  dimmed: {
    opacity: 0.7,
  },
  hint: {
    textAlign: 'center',
    marginTop: spacing.sm,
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
