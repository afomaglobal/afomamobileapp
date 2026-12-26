import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MIN_PASSWORD, PASSWORD_TOO_SHORT } from '../../../constants/auth';
import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { PasswordField } from '../../../components/ui/PasswordField';
import { spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { askPasswordCode, refusal, type SentCode } from '../api/passwordApi';
import { useAuth } from '../hooks/useAuth';
import { useOtpResendCooldown } from '../hooks/useOtpResendCooldown';
import { isCompleteOtp, isWrongCode } from '../utils/otp';
import { AuthErrorText, OtpInput } from './AuthForm';

interface NewPasswordFormProps {
  sent: SentCode;
  submitLabel: string;
  /** The password is set, and the person is signed in with it. */
  onDone: () => void;
}

/** The emailed code and a new password: after Forgot Password, and in Account Details. */
export function NewPasswordForm({ sent, submitLabel, onDone }: NewPasswordFormProps) {
  const { setPasswordWithCode } = useAuth();
  const [otpToken, setOtpToken] = useState(sent.otpToken);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const { secondsRemaining, canResend, restartCooldown } = useOtpResendCooldown(true);

  const submit = async () => {
    if (busy || done) {
      return;
    }
    if (!isCompleteOtp(code)) {
      setCodeError('Enter the 6-digit code from your email.');
      return;
    }
    if (password.length < MIN_PASSWORD) {
      setPasswordError(PASSWORD_TOO_SHORT);
      return;
    }
    setBusy(true);
    setCodeError(null);
    setPasswordError(undefined);
    try {
      await setPasswordWithCode(code, otpToken, password);
      setDone(true);
      onDone();
    } catch (error) {
      if (refusal(error) === 'PASSWORD_WEAK') {
        setPasswordError(getErrorMessage(error));
      } else {
        setCodeError(getErrorMessage(error));
        if (isWrongCode(error)) {
          setCode('');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (busy || !canResend) {
      return;
    }
    setBusy(true);
    setCodeError(null);
    try {
      setOtpToken((await askPasswordCode(sent.email)).otpToken);
      setCode('');
      restartCooldown();
    } catch (error) {
      setCodeError(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.form}>
      <View>
        <OtpInput
          value={code}
          onChange={(value) => {
            setCode(value);
            setCodeError(null);
          }}
          onComplete={() => undefined}
          error={Boolean(codeError)}
          disabled={busy}
          checking={busy && isCompleteOtp(code)}
          verified={done}
        />
        <AuthErrorText message={codeError} />
      </View>
      <PasswordField
        label="New Password"
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          setPasswordError(undefined);
        }}
        error={passwordError}
        placeholder={`At least ${MIN_PASSWORD} characters`}
        textContentType="newPassword"
        autoComplete="new-password"
        editable={!busy && !done}
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
      />
      <AppButton label={submitLabel} fullWidth size="lg" shape="pill" loading={busy} onPress={() => void submit()} />
      <View style={styles.resend}>
        <AppText variant="bodySmall" color="textSecondary">
          Didn&apos;t receive the code?{' '}
        </AppText>
        {canResend ? (
          <Pressable accessibilityRole="button" hitSlop={spacing.md} disabled={busy} onPress={() => void resend()}>
            <AppText variant="bodySmall" color="textLink" style={styles.link}>
              Resend
            </AppText>
          </Pressable>
        ) : (
          <AppText variant="bodySmall" color="textSecondary">
            Resend in {secondsRemaining}s
          </AppText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  resend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  link: { fontWeight: '600' },
});
