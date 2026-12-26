import { PhoneField } from '../../../components/forms/PhoneField';
import { AddressAutocompleteInput } from '../../../components/forms/AddressAutocompleteInput';
import { useMemo, useRef } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  CountryStateFields,
  DateField,
  KeyboardAwareFormScreen,
  useKeyboardAwareForm,
} from '../../../components/forms';
import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import type { ShoppingStackParamList } from '../../../app/navigation/types';
import {
  marketplaceScrollProps,
  useMarketplaceScrollHandler,
} from '../../../app/navigation/marketplaceChrome';
import { useAuth } from '../../auth/hooks/useAuth';
import { useRequireAuth } from '../../auth/hooks/useRequireAuth';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { resolveBackendUserDocumentId } from '../../auth/utils/resolveBackendUserDocumentId';
import { PasswordCard } from '../components/PasswordCard';
import { AccountGenderSelector } from '../components/AccountGenderSelector';
import { useAccountDetails } from '../hooks/useAccountDetails';
import { useDeleteAccount } from '../hooks/useDeleteAccount';
import { ContactLine, InfoCard, OrderButton } from '../../orders/components/OrderCards';
import { PayoutAccountCard } from '../../payout/components/PayoutAccountCard';
import { buildStorefrontAccountDeletionUrl } from '../../../utils/storefrontUrl';

type Props = NativeStackScreenProps<ShoppingStackParamList, 'AccountDetails'>;

const ACCOUNT_DETAILS_RETURN_TO = authReturnTo.accountDetails();

export function AccountDetailsScreen(_props: Props) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const formControls = useKeyboardAwareForm(scrollRef);
  const onFieldFocus = formControls.onFieldFocus;
  const onMarketplaceScroll = useMarketplaceScrollHandler();
  const { isAuthorized } = useRequireAuth(ACCOUNT_DETAILS_RETURN_TO);
  const { user } = useAuth();
  const authUserId = resolveBackendUserDocumentId(user);

  const {
    values,
    fieldErrors,
    isLoading,
    isSaving,
    loadError,
    saveError,
    saveSuccessMessage,
    updateField,
    updateCountryState,
    applyAddress,
    saveProfile,
    retry,
  } = useAccountDetails(authUserId, user);
  const {
    confirmAndDelete,
    isDeleting,
    error: deleteError,
    summary: deleteSummary,
  } = useDeleteAccount(authUserId);

  const countryStateValue = useMemo(
    () => ({
      country: values.country,
      state: values.state,
      countryCode: values.countryCode,
      stateCode: values.stateCode,
    }),
    [values.country, values.countryCode, values.state, values.stateCode],
  );

  if (!isAuthorized) {
    return (
      <View style={[styles.centeredState, { paddingBottom: insets.bottom }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (isAuthorized && !user?.accessToken) {
    return (
      <View style={[styles.centeredState, { paddingBottom: insets.bottom }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={[styles.centeredState, { paddingBottom: insets.bottom }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <AppText variant="bodySmall" color="textMuted">
          Loading account details...
        </AppText>
      </View>
    );
  }

  return (
    <KeyboardAwareFormScreen
      scrollRef={scrollRef}
      formControls={formControls}
      contentContainerStyle={styles.content}
      scrollProps={{
        onScroll: onMarketplaceScroll,
        ...marketplaceScrollProps,
      }}
    >
      {loadError ? (
        <ErrorState message={loadError} onAction={() => void retry()} style={styles.banner} />
      ) : null}

      <InfoCard icon="person-outline" title="Personal Details">
        <View style={styles.fields}>
          <View style={styles.pair}>
            <View style={styles.half}>
              <AppInput
                tone="surface"
                label="First Name *"
                value={values.firstName}
                onChangeText={(text) => updateField('firstName', text)}
                onFocus={onFieldFocus}
                error={fieldErrors.firstName}
                autoCapitalize="words"
                editable={!isSaving}
              />
            </View>
            <View style={styles.half}>
              <AppInput
                tone="surface"
                label="Last Name *"
                value={values.lastName}
                onChangeText={(text) => updateField('lastName', text)}
                onFocus={onFieldFocus}
                error={fieldErrors.lastName}
                autoCapitalize="words"
                editable={!isSaving}
              />
            </View>
          </View>
          <AccountGenderSelector
            tone="surface"
            value={values.gender}
            onChange={(nextValue) => updateField('gender', nextValue)}
            error={fieldErrors.gender}
          />
          <DateField
            tone="surface"
            label="Date of Birth"
            value={values.dob}
            onChange={(nextValue) => updateField('dob', nextValue)}
            error={fieldErrors.dob}
            placeholder="Pick a date"
            disabled={isSaving}
          />
        </View>
      </InfoCard>

      <InfoCard icon="mail-outline" title="Contact">
        <View style={styles.fields}>
          <AppInput
            tone="surface"
            label="Email *"
            value={values.email}
            onChangeText={(text) => updateField('email', text)}
            onFocus={onFieldFocus}
            error={fieldErrors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!isSaving}
          />
          <PhoneField
            tone="surface"
            label="Contact Number (Optional)"
            value={values.phone}
            onChange={(phone) => updateField('phone', phone)}
            country={values.countryCode || values.country}
            onFocus={onFieldFocus}
            error={fieldErrors.phone}
            disabled={isSaving}
          />
        </View>
      </InfoCard>

      <InfoCard icon="location-outline" title="Address (Optional)">
        <AppText variant="bodySmall">
          Checkout asks for delivery details when you place an order.
          {user?.userRole === 'affiliate'
            ? " You are paid in your country's currency. If you change it, update your payout account too."
            : ' If you add an address, fill in every field.'}
        </AppText>
        <View style={styles.fields}>
          <CountryStateFields
            tone="surface"
            value={countryStateValue}
            onChange={updateCountryState}
            countryError={fieldErrors.country}
            stateError={fieldErrors.state}
            disabled={isSaving}
          />
          <AddressAutocompleteInput
            countryCode={values.countryCode}
            onSelectAddress={({ postalCode, ...address }) => applyAddress({ ...address, zipCode: postalCode })}
            tone="surface"
            label="Street Address"
            value={values.streetAddress}
            onChangeText={(text) => updateField('streetAddress', text)}
            onFocus={onFieldFocus}
            error={fieldErrors.streetAddress}
            editable={!isSaving}
          />
          <View style={styles.pair}>
            <View style={styles.half}>
              <AppInput
                tone="surface"
                label="City"
                value={values.city}
                onChangeText={(text) => updateField('city', text)}
                onFocus={onFieldFocus}
                error={fieldErrors.city}
                autoCapitalize="words"
                editable={!isSaving}
              />
            </View>
            <View style={styles.half}>
              <AppInput
                tone="surface"
                label="Zip/Postal Code"
                value={values.zipCode}
                onChangeText={(text) => updateField('zipCode', text)}
                onFocus={onFieldFocus}
                error={fieldErrors.zipCode}
                autoCapitalize="characters"
                editable={!isSaving}
              />
            </View>
          </View>
        </View>
      </InfoCard>

      {/* Beside the button: at the top of the screen nobody would see it. */}
      {saveError ? <ErrorState message={saveError} style={styles.banner} /> : null}
      {saveSuccessMessage ? (
        <View style={styles.saved} accessibilityRole="alert">
          <Ionicons name="checkmark-circle" size={20} color={colors.success} />
          <AppText variant="bodySmall" color="success" style={styles.half}>
            {saveSuccessMessage}
          </AppText>
        </View>
      ) : null}
      <OrderButton label="Save Changes" kind="main" loading={isSaving} onPress={() => void saveProfile()} />

      {user?.userRole === 'affiliate' ? <PayoutAccountCard /> : null}

      {user?.email ? <PasswordCard email={user.email} /> : null}

      <InfoCard icon="trash-outline" title="Delete Account">
        <AppText variant="bodySmall">{deleteSummary}</AppText>
        <ContactLine text="Read more about deleting your account" url={buildStorefrontAccountDeletionUrl()} />
        {deleteError ? (
          <AppText variant="bodySmall" color="error" accessibilityRole="alert">
            {deleteError}
          </AppText>
        ) : null}
        <OrderButton label="Delete Account" kind="danger" loading={isDeleting} disabled={isSaving} onPress={confirmAndDelete} />
      </InfoCard>
    </KeyboardAwareFormScreen>
  );
}

const styles = StyleSheet.create({
  // Not wider than reads well on a tablet.
  content: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: spacing.md, gap: spacing.md },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
    gap: spacing.md,
  },
  fields: { gap: spacing.md },
  pair: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1, minWidth: 0 },
  banner: { alignSelf: 'stretch', marginHorizontal: 0 },
  saved: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.large,
    backgroundColor: colors.successBg,
  },
});
