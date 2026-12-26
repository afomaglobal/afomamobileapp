import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { MIN_PASSWORD, PASSWORD_TOO_SHORT } from '../../../constants/auth';
import { AppText } from '../../../components/ui/AppText';
import { BottomSheet } from '../../../components/ui/BottomSheet';
import { PasswordField } from '../../../components/ui/PasswordField';
import { colors, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import {
  askPasswordCode,
  hasPassword as loadHasPassword,
  refusal,
  type SentCode,
} from '../../auth/api/passwordApi';
import { NewPasswordForm } from '../../auth/components/NewPasswordForm';
import { useAuth } from '../../auth/hooks/useAuth';
import { ButtonRow, InfoCard, OrderButton } from '../../orders/components/OrderCards';

/** Both take the current password; `change` a new one too. */
function CurrentPasswordSheet({
  change,
  onForgot,
  onDone,
  onClose,
}: {
  change: boolean;
  onForgot: () => void;
  onDone: () => void;
  onClose: () => void;
}) {
  const { changePassword, removePassword } = useAuth();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ current?: string; password?: string }>({});
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (saving) {
      return;
    }
    if (!current) {
      setErrors({ current: 'Enter your current password.' });
      return;
    }
    if (change && password.length < MIN_PASSWORD) {
      setErrors({ password: PASSWORD_TOO_SHORT });
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      await (change ? changePassword(current, password) : removePassword(current));
      onDone();
    } catch (error) {
      setErrors({ [refusal(error) === 'PASSWORD_WEAK' ? 'password' : 'current']: getErrorMessage(error) });
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      visible
      withFields
      title={change ? 'Change Password' : 'Remove Password'}
      onClose={() => !saving && onClose()}
      backgroundColor={colors.background}
      contentContainerStyle={styles.sheet}
    >
      <AppText variant="bodySmall">
        {change ? '' : 'You will sign in with a code we email you. '}Your other devices will be signed out.
      </AppText>
      <PasswordField
        label="Current Password"
        value={current}
        onChangeText={(value) => {
          setCurrent(value);
          setErrors({});
        }}
        error={errors.current}
        textContentType="password"
        autoComplete="current-password"
        editable={!saving}
      />
      {change ? (
        <PasswordField
          label="New Password"
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            setErrors({});
          }}
          error={errors.password}
          placeholder={`At least ${MIN_PASSWORD} characters`}
          textContentType="newPassword"
          autoComplete="new-password"
          editable={!saving}
        />
      ) : null}
      <OrderButton
        label={change ? 'Save Password' : 'Remove Password'}
        kind="main"
        loading={saving}
        onPress={() => void submit()}
      />
      <OrderButton label="Forgot Password?" disabled={saving} onPress={onForgot} />
    </BottomSheet>
  );
}

/** Account Details: set, change or remove the signed-in person's password. */
export function PasswordCard({ email }: { email: string }) {
  const [hasPassword, setHasPassword] = useState<boolean | null | undefined>(undefined); // undefined: loading, null: failed
  const [sheet, setSheet] = useState<'change' | 'remove' | SentCode | null>(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setHasPassword(undefined);
    try {
      setHasPassword(await loadHasPassword());
    } catch {
      setHasPassword(null);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const sendCode = async () => {
    if (sending) {
      return;
    }
    setSending(true);
    setSheet(null);
    try {
      setSheet(await askPasswordCode(email));
    } catch (error) {
      Alert.alert('Code Not Sent', getErrorMessage(error));
    } finally {
      setSending(false);
    }
  };
  const done = (now: boolean, title: string) => {
    setSheet(null);
    setHasPassword(now);
    Alert.alert(title, 'Your other devices were signed out.');
  };

  return (
    <InfoCard icon="lock-closed-outline" title="Password">
      <AppText variant="bodySmall">
        {hasPassword === undefined
          ? 'Loading...'
          : hasPassword === null
            ? "We couldn't check your password."
            : hasPassword
              ? 'You can sign in with your password or an emailed code.'
              : 'No password. You sign in with an emailed code.'}
      </AppText>
      <View>
        {hasPassword ? (
          <ButtonRow>
            <OrderButton label="Change" accessibilityLabel="Change Password" disabled={sending} onPress={() => setSheet('change')} />
            <OrderButton label="Remove" accessibilityLabel="Remove Password" disabled={sending} onPress={() => setSheet('remove')} />
          </ButtonRow>
        ) : null}
        {hasPassword === false ? <OrderButton label="Set a Password" loading={sending} onPress={() => void sendCode()} /> : null}
        {hasPassword === null ? <OrderButton label="Try Again" onPress={() => void load()} /> : null}
      </View>
      {typeof sheet === 'string' ? (
        <CurrentPasswordSheet
          key={sheet}
          change={sheet === 'change'}
          onForgot={() => void sendCode()}
          onClose={() => setSheet(null)}
          onDone={() => (sheet === 'change' ? done(true, 'Password Changed') : done(false, 'Password Removed'))}
        />
      ) : null}
      {sheet && typeof sheet === 'object' ? (
        <BottomSheet
          visible
          withFields
          title={hasPassword ? 'Set a New Password' : 'Set a Password'}
          onClose={() => setSheet(null)}
          backgroundColor={colors.background}
          contentContainerStyle={styles.sheet}
        >
          <AppText variant="bodySmall">
            We sent a 6-digit code to {sheet.email}. Your other devices will be signed out.
          </AppText>
          <NewPasswordForm sent={sheet} submitLabel="Save Password" onDone={() => done(true, 'Password Saved')} />
        </BottomSheet>
      ) : null}
    </InfoCard>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: spacing.md, paddingBottom: spacing.lg },
});
