import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { CountryStateFields } from '../../../components/forms';
import { AppButton } from '../../../components/ui/AppButton';
import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import type { AuthStackParamList } from '../../../app/navigation/types';
import { ApiError } from '../../../services/api/errors';
import { colors, radius, spacing } from '../../../design-system';
import {
  registerAffiliate,
  registerBuyer,
  registerSeller,
} from '../api/registrationApi';
import { loadAffiliateForSignUp, lookUpAffiliate } from '../../affiliate/utils/affiliateLink';
import { AuthErrorText } from '../components/AuthForm';
import { AuthFlowScreen } from '../components/AuthFlowScreen';
import { ProviderButtons } from '../components/ProviderButtons';
import { RegistrationAgreeField } from '../components/RegistrationAgreeField';
import { WaitingBag } from '../components/SignInMotion';
import { AffiliateCodeField } from '../components/AffiliateCodeField';
import {
  createEmptyRegistrationFormValues,
  type RegistrationFormErrors,
  type RegistrationFormField,
  type RegistrationFormValues,
} from '../types/registration';
import type { ProviderAccount } from '../types';
import { useRegistrationCountryOptions } from '../utils/registrationCountries';
import { useAuth } from '../hooks/useAuth';
import { completeAuthNavigation } from '../utils/authNavigation';
import { otherEmail } from '../utils/providerAnswer';
import { validateRegistrationForm } from '../utils/registrationValidation';

const CODE_UNKNOWN = 'No affiliate has this code. Check it, or leave it empty.';

type Props = NativeStackScreenProps<AuthStackParamList, 'RegisterAccount'>;

export function RegisterAccountScreen({ navigation, route }: Props) {
  const { accountType, returnTo } = route.params;
  /** The Google or Apple account they came with, or picked here. */
  const [account, setAccount] = useState(route.params.account);
  const [checking, setChecking] = useState<ProviderAccount['provider'] | null>(null);
  const { signInWithProvider } = useAuth();
  const isSeller = accountType === 'seller';
  const isAffiliate = accountType === 'affiliate';
  const countryOptions = useRegistrationCountryOptions();

  const [values, setValues] = useState<RegistrationFormValues>(() => ({
    ...createEmptyRegistrationFormValues(),
    ...(account
      ? { firstName: account.firstName, lastName: account.lastName, email: account.email }
      : {}),
  }));
  const [fieldErrors, setFieldErrors] = useState<RegistrationFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  /** Whose affiliate code is in the form. */
  const [invitedBy, setInvitedBy] = useState('');

  // Came through an affiliate's link in the last 30 days.
  useEffect(() => {
    if (!isSeller) return;
    void loadAffiliateForSignUp().then((affiliate) => {
      if (!affiliate) return;
      setValues((current) => (current.affiliateCode ? current : { ...current, affiliateCode: affiliate.code }));
      setInvitedBy(affiliate.firstName ?? '');
    });
  }, [isSeller]);

  const checkAffiliateCode = async () => {
    if (!values.affiliateCode.trim() || invitedBy) return;
    const { affiliate, unknown } = await lookUpAffiliate(values.affiliateCode);
    setInvitedBy(affiliate?.firstName ?? '');
    if (unknown) setFieldErrors((current) => ({ ...current, affiliateCode: CODE_UNKNOWN }));
  };

  const screenCopy = useMemo(
    () =>
      isAffiliate
        ? {
            title: 'Become an affiliate',
            subtitle:
              'Share your own link and coupon codes, and earn a commission on the orders and shops they bring. We review each application before you can start.',
            submitLabel: 'Send Application',
          }
        : isSeller
        ? {
            title: 'Register as seller',
            subtitle:
              'Join small businesses selling on AFOMA. Complete the form below to create your seller account.',
            submitLabel: 'Register as seller',
          }
        : {
            title: 'Register as buyer',
            subtitle: 'Create your buyer account to shop, track orders, and save addresses.',
            submitLabel: 'Create account',
          },
    [isAffiliate, isSeller],
  );

  const handleChange = <K extends RegistrationFormField>(field: K, nextValue: RegistrationFormValues[K]) => {
    if (field === 'affiliateCode') setInvitedBy('');
    setValues((current) => ({ ...current, [field]: nextValue }));
    setFieldErrors((current) => {
      if (!current[field]) {
        return current;
      }

      const next = { ...current };
      delete next[field];
      return next;
    });
    setSubmitError(null);
  };

  /** Google or Apple fills in the form; someone who has an AFOMA account is signed in instead. */
  const continueWith = async (picked: ProviderAccount) => {
    setChecking(picked.provider);
    try {
      const result = await signInWithProvider(picked);
      if (result.kind === 'signedIn') {
        completeAuthNavigation(navigation, returnTo);
      } else if (result.kind === 'confirmEmail') {
        navigation.navigate('OtpVerification', {
          email: result.email,
          otpToken: result.otpToken,
          returnTo,
          connecting: result.account,
        });
      } else {
        const { firstName, lastName, email } = result.account;
        setAccount(result.account);
        // What they typed stays where Google or Apple gave nothing.
        setValues((typed) => ({
          ...typed,
          firstName: firstName || typed.firstName,
          lastName: lastName || typed.lastName,
          email: email || typed.email,
        }));
        setFieldErrors({});
      }
    } finally {
      setChecking(null);
    }
  };

  /** Someone who came with Google or Apple is signed in or connected right away; anyone else, and if that fails, signs in next. */
  const finish = async () => {
    if (account && !isAffiliate) {
      const { provider, credential } = account;
      const email = otherEmail(account, values.email);
      try {
        const result = await signInWithProvider({ provider, credential }, email);
        if (result.kind === 'signedIn') {
          completeAuthNavigation(navigation, returnTo);
          return;
        }
        if (result.kind === 'confirmEmail') {
          navigation.replace('OtpVerification', {
            email: result.email,
            otpToken: result.otpToken,
            returnTo,
            connecting: { ...result.account, email },
          });
          return;
        }
      } catch {
        // The account exists; they can still sign in by email.
      }
    }
    navigation.replace('RegistrationSuccess', { accountType });
  };

  const handleSubmit = async () => {
    const errors = validateRegistrationForm(values, accountType);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setLoading(true);
    setSubmitError(null);

    try {
      if (isSeller) {
        await registerSeller({
          enableProduct: false,
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          email: values.email.trim().toLowerCase(),
          country: values.country,
          userRole: 'seller',
          status: 'Approved',
          countryCode: values.countryCode,
          ...(values.affiliateCode.trim() ? { affiliateCode: values.affiliateCode.trim() } : {}),
          ...(values.state.trim() ? { state: values.state.trim() } : {}),
          ...(values.stateCode.trim() ? { stateCode: values.stateCode.trim() } : {}),
          ...(values.city.trim() ? { city: values.city.trim() } : {}),
          ...(values.zipCode.trim() ? { ZipCode: values.zipCode.trim() } : {}),
          ...(values.streetAddress.trim() ? { streetAddress: values.streetAddress.trim() } : {}),
        });

        // New sellers start on a free trial; no plan choice or payment happens in the app.
        await finish();
        return;
      } else if (isAffiliate) {
        await registerAffiliate({
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          email: values.email.trim().toLowerCase(),
          userRole: 'affiliate',
          country: values.country,
          countryCode: values.countryCode,
        });
      } else {
        const response = await registerBuyer({
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          email: values.email.trim().toLowerCase(),
          userRole: 'customer',
        });

        const message =
          typeof response === 'object' &&
          response !== null &&
          'message' in response &&
          typeof (response as { message?: unknown }).message === 'string'
            ? (response as { message: string }).message
            : '';

        if (message === 'User is Alredy Exist') {
          setSubmitError('An account with this email already exists.');
          setFieldErrors((current) => ({ ...current, email: 'Email is already in use.' }));
          return;
        }
      }

      await finish();
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 403) {
        setSubmitError('An account with this email already exists.');
        setFieldErrors((current) => ({ ...current, email: 'Email is already in use.' }));
        return;
      }

      // The server knows no affiliate with that code.
      if (error instanceof ApiError && /affiliate has this code/i.test(error.message)) {
        setInvitedBy('');
        setFieldErrors((current) => ({ ...current, affiliateCode: CODE_UNKNOWN }));
      }

      setSubmitError(
        error instanceof Error ? error.message : 'Registration failed. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFlowScreen
      title={screenCopy.title}
      subtitle={screenCopy.subtitle}
      onBack={() => navigation.goBack()}
      overlay={
        checking ? (
          <WaitingBag label={`Checking your ${checking} account…`} />
        ) : loading ? (
          <WaitingBag
            label={isAffiliate ? 'Sending your application…' : isSeller ? 'Creating your seller account…' : 'Creating your account…'}
          />
        ) : null
      }
      footer={
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Login')}>
          <AppText variant="bodySmall" color="textSecondary" style={styles.signInLink}>
            Already have an account?{' '}
            <AppText variant="bodySmall" color="textLink">
              Sign in
            </AppText>
          </AppText>
        </Pressable>
      }
    >
      {account ? (
        <AppText variant="bodySmall" color="textSecondary">
          {`You're continuing with ${account.provider}${account.hidden ? ', and your own email stays private' : ` as ${account.email}`}. Check your details to finish.`}
        </AppText>
      ) : (
        <ProviderButtons onAccount={continueWith} or="or fill in the form" disabled={loading} />
      )}
      <AppInput
        label="First name *"
        value={values.firstName}
        onChangeText={(next) => handleChange('firstName', next)}
        error={fieldErrors.firstName}
        autoCapitalize="words"
        editable={!loading}
      />
      <AppInput
        label="Last name *"
        value={values.lastName}
        onChangeText={(next) => handleChange('lastName', next)}
        error={fieldErrors.lastName}
        autoCapitalize="words"
        editable={!loading}
      />
      <AppInput
        label="Email *"
        value={values.email}
        onChangeText={(next) => handleChange('email', next)}
        error={fieldErrors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        editable={!loading}
      />
      {isSeller || isAffiliate ? (
        <CountryStateFields
          value={{
            country: values.country,
            state: values.state,
            countryCode: values.countryCode,
            stateCode: values.stateCode,
          }}
          countryOptions={countryOptions}
          onChange={(selection) => {
            handleChange('country', selection.country);
            handleChange('state', selection.state);
            handleChange('countryCode', selection.countryCode);
            handleChange('stateCode', selection.stateCode);
          }}
          countryError={fieldErrors.country}
          disabled={loading}
          required
          showState={false}
          countryLabel="Country"
        />
      ) : null}

      {isSeller ? (
        <AffiliateCodeField
          value={values.affiliateCode}
          onChange={(next) => handleChange('affiliateCode', next)}
          onBlur={() => void checkAffiliateCode()}
          error={fieldErrors.affiliateCode}
          invitedBy={invitedBy}
          disabled={loading}
        />
      ) : null}

      {isSeller ? (
        <View style={styles.trialNote}>
          <AppText variant="label">Seller onboarding</AppText>
          <AppText variant="bodySmall" color="textSecondary">
            New seller accounts include an onboarding period with unlimited listings. You can set up your
            shop and list products from this app during onboarding.
          </AppText>
        </View>
      ) : null}

      {isAffiliate ? (
        <RegistrationAgreeField
          label="I am 18 or older"
          value={values.adult}
          onChange={(next) => handleChange('adult', next)}
          error={fieldErrors.adult}
          disabled={loading}
        />
      ) : null}

      <RegistrationAgreeField
        value={values.agree}
        onChange={(next) => handleChange('agree', next)}
        error={fieldErrors.agree}
        audience={isSeller ? 'seller' : isAffiliate ? 'affiliate' : 'buyer'}
        disabled={loading}
      />

      <AuthErrorText message={submitError} />

      <AppButton
        label={screenCopy.submitLabel}
        fullWidth
        size="lg"
        shape="pill"
        loading={loading}
        onPress={() => void handleSubmit()}
        style={{ marginTop: spacing.sm }}
      />
    </AuthFlowScreen>
  );
}

const styles = StyleSheet.create({
  signInLink: {
    textAlign: 'center',
  },
  trialNote: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.primarySoft,
  },
});
