import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { wasPasskeyUsed } from '../../../services/storage/passkeyStorage';
import { NO_PASSKEY_HINT } from '../utils/passkeyProblem';
import { arePasskeysAvailable } from '../utils/passkeys';
import { AuthErrorText } from './AuthForm';

/** A quiet line for someone whose passkey was never used on this phone; after that ProviderButtons has a button. */
export function PasskeyLink({
  onPasskey,
  disabled = false,
}: {
  /** False when none was picked: shows NO_PASSKEY_HINT. */
  onPasskey: () => Promise<boolean | void>;
  disabled?: boolean;
}) {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    if (arePasskeysAvailable()) {
      void wasPasskeyUsed().then((used) => setShow(!used));
    }
  }, []);

  if (!show) {
    return null;
  }

  const pick = async () => {
    setBusy(true);
    setError(null);
    setHint(null);
    try {
      if ((await onPasskey()) === false) {
        setHint(NO_PASSKEY_HINT);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Your passkey didn't work. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign in with a passkey"
        hitSlop={spacing.sm}
        disabled={disabled || busy}
        onPress={() => void pick()}
      >
        <AppText variant="bodySmall" color="textSecondary" style={styles.text}>
          Have a passkey?{' '}
          <AppText variant="bodySmall" color="textLink" style={styles.link}>
            {busy ? 'Follow your phone…' : 'Sign in with it'}
          </AppText>
        </AppText>
      </Pressable>
      <AuthErrorText message={error} />
      {hint ? (
        <AppText variant="bodySmall" color="textSecondary" style={styles.text}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.sm },
  text: { textAlign: 'center' },
  link: { fontWeight: '600' },
});
