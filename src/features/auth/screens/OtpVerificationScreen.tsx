import { useCallback, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { HeaderBackButton } from '../../../components/ui/HeaderBackButton';
import { completeAuthAfterTick, completeAuthNavigation } from '../utils/authNavigation';
import type { AuthStackParamList, RootStackParamList } from '../../../app/navigation/types';
import {
  marketplaceScrollProps,
  useMarketplaceFooterContentInset,
  useMarketplaceScrollHandler,
} from '../../../app/navigation/marketplaceChrome';
import { colors, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { AuthErrorText, OtpInput } from '../components/AuthForm';
import { CodeEnvelope } from '../components/SignInMotion';
import { useAuth } from '../hooks/useAuth';
import { useOtpResendCooldown } from '../hooks/useOtpResendCooldown';
import { isCompleteOtp, isWrongCode } from '../utils/otp';

type Props = NativeStackScreenProps<AuthStackParamList, 'OtpVerification'>;

export function OtpVerificationScreen({ navigation, route }: Props) {
  const { email, otpToken: initialOtpToken, returnTo, connecting, afterPassword } = route.params;
  const { requestOtp, verifyOtp, signInWithProvider, signInWithPassword } = useAuth();
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const footerInset = useMarketplaceFooterContentInset();
  const onMarketplaceScroll = useMarketplaceScrollHandler();

  const [otpToken, setOtpToken] = useState(initialOtpToken);
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [otpError, setOtpError] = useState(false);

  const { secondsRemaining, canResend, restartCooldown } = useOtpResendCooldown(true);

  const handleVerify = useCallback(
    async (code: string) => {
      if (!isCompleteOtp(code) || loading) {
        if (!isCompleteOtp(code)) {
          setOtpError(true);
          setError('Enter the 6-digit code');
        }
        return;
      }

      setLoading(true);
      setError(null);
      setOtpError(false);

      try {
        await verifyOtp({ otp: code, otpToken });
        setVerified(true);
        completeAuthAfterTick(rootNavigation, returnTo);
      } catch (err) {
        setOtpError(true);
        setError(getErrorMessage(err, 'Invalid OTP'));
        if (isWrongCode(err)) {
          setOtp('');
        }
      } finally {
        setLoading(false);
      }
    },
    [loading, otpToken, returnTo, rootNavigation, verifyOtp],
  );

  const handleResend = async () => {
    if (!canResend || resending) {
      return;
    }

    setResending(true);
    setError(null);
    setOtpError(false);
    setOtp('');

    try {
      if (connecting) {
        const result = await signInWithProvider(connecting, connecting.email);
        if (result.kind === 'signedIn') {
          completeAuthNavigation(rootNavigation, returnTo);
          return;
        }
        if (result.kind === 'confirmEmail') {
          setOtpToken(result.otpToken);
        }
      } else if (afterPassword) {
        const result = await signInWithPassword(email);
        if (result.kind === 'signedIn') {
          completeAuthNavigation(rootNavigation, returnTo);
          return;
        }
        setOtpToken(result.otpToken);
      } else {
        const response = await requestOtp(email);
        setOtpToken(response.otpToken);
      }
      restartCooldown();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to resend OTP'));
    } finally {
      setResending(false);
    }
  };

  return (
    <View style={styles.flex}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
          <HeaderBackButton onPress={() => (verified ? completeAuthNavigation(rootNavigation, returnTo) : navigation.goBack())} />
          <AppText variant="h3" style={styles.headerTitle}>
            Verification
          </AppText>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.headerDivider} />

        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: footerInset + spacing.lg },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onScroll={onMarketplaceScroll}
          {...marketplaceScrollProps}
        >
        <View style={styles.heroIconWrap}>
          <CodeEnvelope />
        </View>

        <AppText variant="h2" style={styles.title}>
          Verification Code
        </AppText>
        <AppText variant="body" color="textSecondary" style={styles.subtitle}>
          {connecting ? `To connect your ${connecting.provider} account, enter the code once. ` : ''}
          {afterPassword ? 'Your password is right. To finish signing in, enter the code too. ' : ''}We have sent the code verification to{' '}
          <AppText variant="bodyMedium" style={styles.email}>
            {email}
          </AppText>
        </AppText>

        <OtpInput
          value={otp}
          onChange={(value) => {
            setOtp(value);
            if (otpError) {
              setOtpError(false);
              setError(null);
            }
          }}
          onComplete={(value) => void handleVerify(value)}
          error={otpError}
          checking={loading}
          verified={verified}
          autoFocus
        />

        <AuthErrorText message={error} />

        <AppButton
          label="Submit"
          fullWidth
          size="lg"
          shape="pill"
          loading={loading}
          disabled={!isCompleteOtp(otp) || verified}
          onPress={() => void handleVerify(otp)}
          style={styles.submitButton}
        />

        <View style={styles.resendWrap}>
          <AppText variant="body" color="textSecondary">
            Didn&apos;t receive the code?{' '}
          </AppText>
          {canResend ? (
            <Pressable accessibilityRole="button" onPress={() => void handleResend()} disabled={resending || loading || verified}>
              <AppText variant="bodyMedium" color="textLink" style={styles.resendLink}>
                {resending ? 'Sending...' : 'Resend'}
              </AppText>
            </Pressable>
          ) : (
            <AppText variant="body" color="textMuted">
              Resend in {secondsRemaining}s
            </AppText>
          )}
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  headerTitle: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  headerSpacer: {
    width: 40,
  },
  headerDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    alignItems: 'center',
  },
  heroIconWrap: {
    marginBottom: spacing.xl,
  },
  title: {
    color: colors.textPrimary,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.xl,
    paddingHorizontal: spacing.md,
  },
  email: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  submitButton: {
    marginTop: spacing.xl,
  },
  resendWrap: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
  },
  resendLink: {
    fontWeight: '600',
  },
});
