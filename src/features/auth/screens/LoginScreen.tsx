import { useEffect, useState } from 'react';

import {

  KeyboardAvoidingView,

  Platform,

  Pressable,

  ScrollView,

  StyleSheet,

  View,

} from 'react-native';

import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useSafeAreaInsets } from 'react-native-safe-area-context';



import { AppButton } from '../../../components/ui/AppButton';

import { AppText } from '../../../components/ui/AppText';

import { HeaderBackButton } from '../../../components/ui/HeaderBackButton';

import type { AuthStackParamList } from '../../../app/navigation/types';
import {
  marketplaceScrollProps,
  useMarketplaceFooterContentInset,
  useMarketplaceScrollHandler,
} from '../../../app/navigation/marketplaceChrome';

import { colors, spacing } from '../../../design-system';

import { getErrorMessage } from '../../../services/api/errors';

import { getLastLoginEmail, setLastLoginEmail } from '../../../services/storage/loginEmailStorage';

import { AuthErrorText } from '../components/AuthForm';

import { PasskeyLink } from '../components/PasskeyLink';
import { ProviderButtons } from '../components/ProviderButtons';

import { WaitingBag } from '../components/SignInMotion';

import { LoginEmailField } from '../components/LoginEmailField';

import { LoginHeroArt } from '../components/LoginHeroArt';

import { useAuth } from '../hooks/useAuth';

import type { ProviderAccount } from '../types';

import { completeAuthNavigation, continueShoppingAsGuest, dismissAuthFlow } from '../utils/authNavigation';

import { isValidEmail } from '../utils/validation';



type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;



export function LoginScreen({ navigation, route }: Props) {

  const returnTo = route.params?.returnTo;

  /** They came from Create account to connect a Google or Apple account to the AFOMA account they have. */
  const connecting = route.params?.connecting;

  const { requestOtp, signInWithProvider, signInWithPasskey } = useAuth();

  const insets = useSafeAreaInsets();

  const footerInset = useMarketplaceFooterContentInset();
  const onMarketplaceScroll = useMarketplaceScrollHandler();

  const [email, setEmail] = useState('');

  const [loading, setLoading] = useState(false);

  /** Google or Apple said who they are; AFOMA is signing them in. */
  const [signingIn, setSigningIn] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [emailError, setEmailError] = useState(false);



  useEffect(() => {

    let cancelled = false;



    void (async () => {

      const lastEmail = await getLastLoginEmail();

      if (!cancelled && lastEmail) {

        setEmail(lastEmail);

      }

    })();



    return () => {

      cancelled = true;

    };

  }, []);



  const handleBack = () => {

    if (navigation.canGoBack()) {

      navigation.goBack();

      return;

    }



    dismissAuthFlow(navigation);

  };



  const continueWith = async (account: ProviderAccount, afomaEmail?: string) => {
    const result = await signInWithProvider(account, afomaEmail);
    if (result.kind === 'signedIn') {
      completeAuthNavigation(navigation, returnTo);
    } else if (result.kind === 'newUser') {
      navigation.navigate('RegisterChoice', { account: result.account, returnTo });
    } else {
      navigation.navigate('OtpVerification', {
        email: result.email,
        otpToken: result.otpToken,
        returnTo,
        connecting: { ...result.account, email: afomaEmail },
      });
    }
  };



  /** False when no passkey was picked: the button then shows NO_PASSKEY_HINT. */
  const openWithPasskey = async () => {
    const signedIn = await signInWithPasskey();
    if (signedIn) {
      completeAuthNavigation(navigation, returnTo);
    }
    return signedIn;
  };

  const signInWith = async (account: ProviderAccount) => {
    setSigningIn(true);
    try {
      await continueWith(account);
    } finally {
      setSigningIn(false);
    }
  };



  const handleSubmit = async () => {

    const trimmedEmail = email.trim().toLowerCase();

    if (!isValidEmail(trimmedEmail)) {

      setEmailError(true);

      setError('Enter a valid email address');

      return;

    }



    setLoading(true);

    setError(null);

    setEmailError(false);



    try {

      if (connecting) {
        await continueWith(connecting, trimmedEmail);
        return;
      }

      const { otpToken } = await requestOtp(trimmedEmail);

      await setLastLoginEmail(trimmedEmail);

      navigation.navigate('OtpVerification', { email: trimmedEmail, otpToken, returnTo });

    } catch (err) {

      setEmailError(true);

      setError(getErrorMessage(err, 'Sign-in request failed'));

    } finally {

      setLoading(false);

    }

  };



  return (

    <View style={styles.flex}>

      <KeyboardAvoidingView

        style={styles.flex}

        behavior={Platform.OS === 'ios' ? 'padding' : undefined}

      >

        <ScrollView

          contentContainerStyle={[

            styles.content,

            {

              paddingTop: insets.top + spacing.lg,

              paddingBottom: footerInset + spacing.lg,

            },

          ]}

          keyboardShouldPersistTaps="handled"

          showsVerticalScrollIndicator={false}

          onScroll={onMarketplaceScroll}

          {...marketplaceScrollProps}

        >

          <View style={styles.topBar}>

            <HeaderBackButton onPress={handleBack} accessibilityLabel="Go back" />

          </View>



          <AppText variant="h1" style={styles.title}>

            {connecting ? `Connect your ${connecting.provider} account` : 'Login Account'}

          </AppText>



          {connecting ? (
            <AppText variant="body" color="textSecondary" style={styles.connectText}>
              Enter the email of the AFOMA account you already have. Next time, {connecting.provider} signs you in to it.
            </AppText>
          ) : (
            <ProviderButtons onAccount={signInWith} onPasskey={openWithPasskey} disabled={loading} />
          )}



          <View style={styles.form}>

            <LoginEmailField

              value={email}

              onChangeText={(value) => {

                setEmail(value);

                if (emailError) {

                  setEmailError(false);

                  setError(null);

                }

              }}

              error={emailError}

              editable={!loading}

              autoFocus

              onSubmitEditing={() => void handleSubmit()}

            />



            {error ? (
              <AuthErrorText message={error} />
            ) : (
              <AppText variant="bodySmall" color="textSecondary">
                We&apos;ll email you a 6-digit code. No password needed.
              </AppText>
            )}



            <AppButton

              label="Continue"

              fullWidth

              size="lg"

              shape="pill"

              loading={loading}

              onPress={() => void handleSubmit()}

              style={styles.signInButton}

            />

          </View>



          <View style={styles.footerSection}>

            <AppButton

              label="Continue without signing in"

              fullWidth

              size="md"

              variant="ghost"

              onPress={() => continueShoppingAsGuest(navigation)}

              style={styles.guestButton}

            />

            <Pressable

              accessibilityRole="button"

              onPress={() => navigation.navigate('RegisterChoice')}

              style={styles.registerWrap}

            >

              <AppText variant="bodySmall" color="textSecondary" style={styles.registerText}>

                Don&apos;t have an account?{' '}

                <AppText variant="bodySmall" color="textLink" style={styles.registerLink}>

                  Register here

                </AppText>

              </AppText>

            </Pressable>

            {connecting ? null : <PasskeyLink onPasskey={openWithPasskey} disabled={loading || signingIn} />}

            <LoginHeroArt />

          </View>

        </ScrollView>

      </KeyboardAvoidingView>

      {signingIn ? <WaitingBag label="Signing you in…" /> : null}

    </View>

  );

}



const styles = StyleSheet.create({

  flex: {

    flex: 1,

    backgroundColor: colors.background,

  },

  content: {

    flexGrow: 1,

    paddingHorizontal: spacing.xl,

  },

  topBar: {

    marginBottom: spacing.lg,

  },

  title: {

    color: colors.textPrimary,

    fontWeight: '700',

    marginBottom: spacing.xxl,

  },

  connectText: {
    marginBottom: spacing.xxl,
  },

  form: {

    gap: spacing.lg,

  },

  signInButton: {

    marginTop: spacing.sm,

  },

  footerSection: {

    marginTop: spacing.xl,

    gap: spacing.md,

  },

  guestButton: {

    marginTop: spacing.sm,

  },

  registerWrap: {

    alignItems: 'center',

    paddingTop: spacing.xs,

  },

  registerText: {

    textAlign: 'center',

  },

  registerLink: {

    fontWeight: '600',

  },

});


