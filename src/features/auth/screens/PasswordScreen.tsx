import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { AuthStackParamList } from '../../../app/navigation/types';
import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { PasswordField } from '../../../components/ui/PasswordField';
import { spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { askPasswordCode } from '../api/passwordApi';
import { AuthErrorText } from '../components/AuthForm';
import { AuthFlowScreen } from '../components/AuthFlowScreen';
import { WaitingBag } from '../components/SignInMotion';
import { useAuth } from '../hooks/useAuth';
import { completeAuthNavigation } from '../utils/authNavigation';

type Props = NativeStackScreenProps<AuthStackParamList, 'Password'>;

/** After the email. Everyone gets this screen, so it doesn't tell who has an account or a password. */
export function PasswordScreen({ navigation, route }: Props) {
  const { email, returnTo } = route.params;
  const { requestOtp, signInWithPassword } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'password' | 'code' | 'forgot' | null>(null);

  const run = async (what: 'password' | 'code' | 'forgot', action: () => Promise<void>) => {
    if (busy) {
      return;
    }
    setBusy(what);
    setError(null);
    try {
      await action();
    } catch (problem) {
      const message = getErrorMessage(problem, 'Something went wrong. Please try again.');
      setError(/not\s*exist/i.test(message) ? "We couldn't find an account with that email." : message);
    } finally {
      setBusy(null);
    }
  };

  const signIn = () => {
    if (!password) {
      setError('Enter your password, or get a code by email.');
      return;
    }
    void run('password', async () => {
      const result = await signInWithPassword(email, password);
      if (result.kind === 'signedIn') {
        completeAuthNavigation(navigation, returnTo);
        return;
      }
      navigation.navigate('OtpVerification', { email: result.email, otpToken: result.otpToken, returnTo, afterPassword: true });
    });
  };
  const sendCode = () =>
    void run('code', async () => {
      const { otpToken } = await requestOtp(email);
      navigation.navigate('OtpVerification', { email, otpToken, returnTo });
    });
  const forgot = () =>
    void run('forgot', async () => {
      navigation.navigate('NewPassword', { ...(await askPasswordCode(email)), returnTo });
    });

  return (
    <AuthFlowScreen title="Enter Your Password" subtitle={`Signing in as ${email}`} onBack={() => navigation.goBack()} overlay={busy === 'password' ? <WaitingBag label="Signing you in…" /> : null}>
      <PasswordField
        label="Password"
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          setError(null);
        }}
        textContentType="password"
        autoComplete="current-password"
        autoFocus
        editable={!busy}
        returnKeyType="done"
        onSubmitEditing={signIn}
      />
      <Pressable accessibilityRole="button" hitSlop={spacing.md} disabled={Boolean(busy)} onPress={forgot} style={styles.forgot}>
        <AppText variant="bodySmall" color="textLink" style={styles.link}>
          {busy === 'forgot' ? 'Sending Code...' : 'Forgot Password?'}
        </AppText>
      </Pressable>
      <AuthErrorText message={error} />
      <AppButton
        label="Sign In"
        fullWidth
        size="lg"
        shape="pill"
        loading={busy === 'password'}
        disabled={Boolean(busy)}
        onPress={signIn}
      />
      <AppText variant="bodySmall" color="textSecondary" style={styles.or}>
        or
      </AppText>
      <AppButton
        label="Email Me a Code Instead"
        variant="outline"
        fullWidth
        size="lg"
        shape="pill"
        loading={busy === 'code'}
        disabled={Boolean(busy)}
        onPress={sendCode}
      />
    </AuthFlowScreen>
  );
}

const styles = StyleSheet.create({
  forgot: { alignSelf: 'flex-end' },
  link: { fontWeight: '600' },
  or: { textAlign: 'center' },
});
