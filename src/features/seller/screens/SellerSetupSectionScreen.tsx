import { PhoneField } from '../../../components/forms/PhoneField';
import { AddressAutocompleteInput } from '../../../components/forms/AddressAutocompleteInput';
import { missesHouseNumber, setAddressField, setAddressRegion } from '../../../utils/geoFields';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorState } from '../../../components/ecommerce/ErrorState';
import {
  CountryStateFields,
  DateField,
  KeyboardAwareFormScreen,
  SelectField,
  useKeyboardAwareForm,
} from '../../../components/forms';
import { AppButton } from '../../../components/ui/AppButton';
import { AppCard } from '../../../components/ui/AppCard';
import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { ImageUploadSourceSheet } from '../../../components/ui/ImageUploadSourceSheet';
import { colors, spacing } from '../../../design-system';
import { AccountGenderSelector } from '../../account/components/AccountGenderSelector';
import type { SellerStackParamList } from '../../../app/navigation/sellerTypes';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { PayoutAccountCard } from '../../payout/components/PayoutAccountCard';
import { usePaidByHand } from '../../payout/hooks/usePaidByHand';
import { SellerPolicyFaqEditor } from '../components/SellerPolicyFaqEditor';
import { SellerSetupImageField } from '../components/SellerSetupImageField';
import { useRequireSeller } from '../hooks/useRequireSeller';
import { useSellerProfile } from '../hooks/useSellerProfile';
import { useSellerSetupImageUpload } from '../hooks/useSellerSetupImageUpload';
import { useSellerSetupSectionSave } from '../hooks/useSellerSetupSectionSave';
import { useShippingCurrencyOptions } from '../shipping/hooks/useShippingCurrencyOptions';
import { navigateAfterSetupSectionSave } from '../utils/sellerSetupNavigation';
import { isSellerSetupFlowComplete } from '../utils/sellerSetupSections';
import {
  getReturnPolicySelectValue,
  isCustomReturnPolicySelection,
  SELLER_CANCELLATION_TIME_OPTIONS,
  SELLER_CUSTOM_RETURN_POLICY_VALUE,
  SELLER_RETURN_POLICY_OPTIONS,
} from '../utils/sellerPolicyOptions';
import {
  getSectionTitle,
  sellerAddressSelectionFromForm,
  SHOP_COUNTRY_OPTIONS,
  validateBasicInfoForm,
  validateCurrencyForm,
  validatePaymentInfoForm,
  validateSellerAddressForm,
  validateSellerDetailsForm,
  validateSellerPoliciesForm,
  type BasicInfoFormValues,
  type CurrencyFormValues,
  type PaymentInfoFormValues,
  type SellerAddressFormValues,
  type SellerDetailsFormValues,
  type SellerPolicyFaqEntry,
  type SellerPoliciesFormValues,
} from '../utils/sellerSetupForms';
import type { CountryStateSelection } from '../../../utils/regionOptions';
import type { SellerSetupImageKind } from '../hooks/useSellerSetupImageUpload';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerSetupSection'>;

const SECTION_RETURN_TO = authReturnTo.sellerSetup();
/** Web `bg-orange-100` — all seller setup inputs, selects, and policy fields. */
const SELLER_SETUP_FIELD_TONE = 'surface' as const;

export function SellerSetupSectionScreen({ route, navigation }: Props) {
  const { section, fromAccount = false } = route.params;
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const formControls = useKeyboardAwareForm(scrollRef);
  const onFieldFocus = formControls.onFieldFocus;
  const { isAuthorized, sellerId } = useRequireSeller(SECTION_RETURN_TO);
  const { profile, isLoading, error, reload, applyProfileUpdate } = useSellerProfile(
    isAuthorized ? sellerId : undefined,
  );
  const { initialValues, isSaving, saveError, saveSuccessMessage, saveSection, emailCodesSheet, setSaveError } =
    useSellerSetupSectionSave(sellerId, section, profile, applyProfileUpdate);
  const {
    isUploading,
    uploadingKind,
    uploadError,
    uploadErrorKind,
    pickAndUpload,
    clearUploadError,
    imageUploadSheetProps,
  } = useSellerSetupImageUpload();

  // Bank details are typed here only where AFOMA pays by hand; elsewhere payouts use the payout account.
  const paidByHand = usePaidByHand(isAuthorized && section === 'paymentInfo');

  const [values, setValues] = useState(initialValues);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [faqDraftQuestion, setFaqDraftQuestion] = useState('');
  const [faqDraftAnswer, setFaqDraftAnswer] = useState('');
  const [faqError, setFaqError] = useState<string | null>(null);

  const currencyPickerValue =
    section === 'currency' ? (values as CurrencyFormValues).currency : undefined;
  const { options: shippingCurrencyOptions } = useShippingCurrencyOptions(currencyPickerValue);

  useEffect(() => {
    if (section === 'domesticShipping' || section === 'internationalShipping') {
      navigation.replace('SellerShippingConfig');
    }
  }, [navigation, section]);

  useEffect(() => {
    setValues(initialValues);
  }, [initialValues]);

  if (section === 'domesticShipping' || section === 'internationalShipping') {
    return (
      <View style={styles.centeredState}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!isAuthorized) {
    return (
      <View style={styles.centeredState}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (isLoading && !profile) {
    return (
      <View style={[styles.centeredState, { paddingBottom: insets.bottom }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <AppText variant="bodySmall" color="textSecondary">
          Loading section...
        </AppText>
      </View>
    );
  }

  if (error && !profile) {
    return (
      <View style={[styles.centeredState, { paddingBottom: insets.bottom }]}>
        <ErrorState message={error} onAction={() => void reload()} />
      </View>
    );
  }

  if (section === 'paymentInfo' && paidByHand.byHand === undefined) {
    return (
      <View style={[styles.centeredState, { paddingBottom: insets.bottom }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (section === 'paymentInfo' && paidByHand.byHand === null) {
    return (
      <View style={[styles.centeredState, { paddingBottom: insets.bottom }]}>
        <ErrorState
          message={paidByHand.error ?? "We couldn't load your payout details."}
          actionLabel="Retry"
          onAction={paidByHand.retry}
        />
      </View>
    );
  }

  if (section === 'paymentInfo' && !paidByHand.byHand) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <PayoutAccountCard />
        {fromAccount ? null : (
          <AppButton
            label="All Setup Steps"
            variant="outline"
            onPress={() => navigation.navigate('SellerSetup')}
            fullWidth
          />
        )}
      </ScrollView>
    );
  }

  const handleSave = async () => {
    let validationErrors: Record<string, string> = {};

    switch (section) {
      case 'basicInfo':
        validationErrors = validateBasicInfoForm(values as BasicInfoFormValues, profile);
        break;
      case 'address':
        validationErrors = validateSellerAddressForm(values as SellerAddressFormValues);
        break;
      case 'sellerDetails':
        validationErrors = validateSellerDetailsForm(values as SellerDetailsFormValues);
        break;
      case 'paymentInfo':
        validationErrors = validatePaymentInfoForm(values as PaymentInfoFormValues);
        break;
      case 'sellerPolicies':
        validationErrors = validateSellerPoliciesForm(values as SellerPoliciesFormValues);
        break;
      case 'currency':
        validationErrors = validateCurrencyForm(values as CurrencyFormValues);
        break;
      default:
        break;
    }

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setSaveError('Please fix the highlighted fields.');
      return;
    }

    setFieldErrors({});
    const wasSetupCompleteBeforeSave = isSellerSetupFlowComplete(profile?.profileSetup, profile);
    const updatedProfile = await saveSection(
      values as
        | BasicInfoFormValues
        | SellerAddressFormValues
        | SellerDetailsFormValues
        | PaymentInfoFormValues
        | SellerPoliciesFormValues
        | CurrencyFormValues,
    );

    if (updatedProfile && fromAccount) {
      navigation.goBack();
    } else if (updatedProfile) {
      navigateAfterSetupSectionSave(navigation, updatedProfile, section, wasSetupCompleteBeforeSave);
    }
  };

  const updateField = (field: string, nextValue: string | boolean | SellerPolicyFaqEntry[]) => {
    setValues((current) => setAddressField(current, field as keyof typeof current, nextValue as never));
    setFieldErrors((current) => {
      if (!current[field]) {
        return current;
      }
      const next = { ...current };
      delete next[field];
      return next;
    });
    setSaveError(null);
  };

  const handleAddressRegionChange = (selection: CountryStateSelection) => {
    setValues((current) => setAddressRegion(current as SellerAddressFormValues, selection));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next.country;
      delete next.state;
      return next;
    });
    setSaveError(null);
  };

  const handleAddressSelect = (patch: Partial<SellerAddressFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setFieldErrors({});
    setSaveError(null);
  };

  const handlePickImage = async (kind: SellerSetupImageKind) => {
    clearUploadError();
    const imageUrl = await pickAndUpload(kind);
    if (!imageUrl) {
      return;
    }

    if (kind === 'profile') {
      updateField('userProfile', imageUrl);
      return;
    }

    if (kind === 'banner') {
      updateField('storeBanner', imageUrl);
      return;
    }

    updateField('storeLogo', imageUrl);
  };

  const handleRemoveImage = (kind: SellerSetupImageKind) => {
    clearUploadError();

    if (kind === 'profile') {
      updateField('userProfile', '');
      return;
    }

    if (kind === 'banner') {
      updateField('storeBanner', '');
      return;
    }

    updateField('storeLogo', '');
  };

  const handleAddFaq = () => {
    const form = values as SellerPoliciesFormValues;
    if (!faqDraftQuestion.trim() || !faqDraftAnswer.trim()) {
      setFaqError('Both question and answer are required.');
      return;
    }

    updateField('faqList', [
      ...form.faqList,
      { question: faqDraftQuestion.trim(), answer: faqDraftAnswer.trim() },
    ]);
    setFaqDraftQuestion('');
    setFaqDraftAnswer('');
    setFaqError(null);
  };

  const handleRemoveFaq = (index: number) => {
    const form = values as SellerPoliciesFormValues;
    updateField(
      'faqList',
      form.faqList.filter((_, itemIndex) => itemIndex !== index),
    );
  };

  const renderForm = () => {
    switch (section) {
      case 'basicInfo': {
        const form = values as BasicInfoFormValues;
        return (
          <>
            <AppInput tone={SELLER_SETUP_FIELD_TONE} label="First name *" value={form.firstName} onChangeText={(v) => updateField('firstName', v)} onFocus={onFieldFocus} error={fieldErrors.firstName} autoCapitalize="words" />
            <AppInput tone={SELLER_SETUP_FIELD_TONE} label="Last name *" value={form.lastName} onChangeText={(v) => updateField('lastName', v)} onFocus={onFieldFocus} error={fieldErrors.lastName} autoCapitalize="words" />
            <AppInput tone={SELLER_SETUP_FIELD_TONE} label="Email address *" value={form.email} onChangeText={(v) => updateField('email', v)} onFocus={onFieldFocus} error={fieldErrors.email} keyboardType="email-address" autoCapitalize="none" />
            <AccountGenderSelector tone={SELLER_SETUP_FIELD_TONE} label="Gender (optional)" allowClear value={form.gender} onChange={(v) => updateField('gender', v)} error={fieldErrors.gender} />
            <DateField tone={SELLER_SETUP_FIELD_TONE} label="Date of birth (optional)" value={form.dob} onChange={(v) => updateField('dob', v)} error={fieldErrors.dob} placeholder="Pick a date" />
            <PhoneField tone={SELLER_SETUP_FIELD_TONE} label="Phone number" value={form.phone} onChange={(v) => updateField('phone', v)} country={profile?.countryCode || profile?.country} onFocus={onFieldFocus} error={fieldErrors.phone} />
          </>
        );
      }
      case 'address': {
        const form = values as SellerAddressFormValues;
        return (
          <>
            <CountryStateFields
              tone={SELLER_SETUP_FIELD_TONE}
              value={sellerAddressSelectionFromForm(form)}
              countryOptions={SHOP_COUNTRY_OPTIONS}
              onChange={handleAddressRegionChange}
              countryError={fieldErrors.country}
              stateError={fieldErrors.state}
              required
            />
            <AddressAutocompleteInput
              countryCode={form.countryCode}
              onSelectAddress={({ postalCode, ...address }) => handleAddressSelect({ ...address, ZipCode: postalCode })}
              tone={SELLER_SETUP_FIELD_TONE}
              label="Street address *"
              value={form.streetAddress}
              onChangeText={(v) => updateField('streetAddress', v)}
              onFocus={onFieldFocus}
              error={fieldErrors.streetAddress}
            />
            {missesHouseNumber(form.streetAddress) ? (
              <AppText variant="caption" color="textSecondary">
                Add your house or shop number so the courier can find you.
              </AppText>
            ) : null}
            <AppInput
              tone={SELLER_SETUP_FIELD_TONE}
              label="City *"
              value={form.city}
              onChangeText={(v) => updateField('city', v)}
              onFocus={onFieldFocus}
              error={fieldErrors.city}
            />
            <AppInput
              tone={SELLER_SETUP_FIELD_TONE}
              label="Postal / ZIP code *"
              value={form.ZipCode}
              onChangeText={(v) => updateField('ZipCode', v)}
              onFocus={onFieldFocus}
              error={fieldErrors.ZipCode}
            />
          </>
        );
      }
      case 'sellerDetails': {
        const form = values as SellerDetailsFormValues;
        return (
          <>
            <View style={styles.imageSection}>
              <AppText variant="bodyMedium" style={styles.subsectionTitle}>
                Shop imagery
              </AppText>
              <AppText variant="caption" color="textSecondary" style={styles.sectionCopy}>
                Profile, banner, and logo appear on your public shop page.
              </AppText>

              <SellerSetupImageField
                label="Profile photo"
                kind="profile"
                imageUrl={form.userProfile}
                isUploading={uploadingKind === 'profile'}
                disabled={isUploading}
                error={uploadErrorKind === 'profile' ? uploadError : null}
                onPick={handlePickImage}
                onRemove={handleRemoveImage}
              />
              <SellerSetupImageField
                label="Banner"
                kind="banner"
                imageUrl={form.storeBanner}
                isUploading={uploadingKind === 'banner'}
                disabled={isUploading}
                error={uploadErrorKind === 'banner' ? uploadError : null}
                onPick={handlePickImage}
                onRemove={handleRemoveImage}
              />
              <SellerSetupImageField
                label="Logo"
                kind="logo"
                imageUrl={form.storeLogo}
                isUploading={uploadingKind === 'logo'}
                disabled={isUploading}
                error={uploadErrorKind === 'logo' ? uploadError : null}
                onPick={handlePickImage}
                onRemove={handleRemoveImage}
              />
            </View>

            <AppText variant="bodyMedium" style={styles.subsectionTitle}>
              Shop details
            </AppText>
            <AppInput
              tone={SELLER_SETUP_FIELD_TONE}
              label="Shop name *"
              value={form.storeTitle}
              onChangeText={(v) => updateField('storeTitle', v)}
              onFocus={onFieldFocus}
              error={fieldErrors.storeTitle}
              placeholder="Amina's Crafts"
            />
            <AppInput tone={SELLER_SETUP_FIELD_TONE} label="About the shop *" value={form.storeDesc} onChangeText={(v) => updateField('storeDesc', v)} onFocus={onFieldFocus} error={fieldErrors.storeDesc} multiline numberOfLines={4} placeholder="Describe your company" style={styles.textArea} />
            <AppText variant="caption" color="textSecondary">
              Maximum 1000 characters allowed.
            </AppText>
            <AppInput tone={SELLER_SETUP_FIELD_TONE} label="TikTok" value={form.tiktok} onChangeText={(v) => updateField('tiktok', v)} onFocus={onFieldFocus} autoCapitalize="none" placeholder="Enter TikTok profile URL" />
            <AppInput tone={SELLER_SETUP_FIELD_TONE} label="Facebook" value={form.facebook} onChangeText={(v) => updateField('facebook', v)} onFocus={onFieldFocus} autoCapitalize="none" placeholder="Enter Facebook profile URL" />
            <AppInput tone={SELLER_SETUP_FIELD_TONE} label="Instagram" value={form.instagram} onChangeText={(v) => updateField('instagram', v)} onFocus={onFieldFocus} autoCapitalize="none" placeholder="Enter Instagram profile URL" />
          </>
        );
      }
      case 'paymentInfo': {
        const form = values as PaymentInfoFormValues;
        return (
          <>
            <PayoutAccountCard />
            <AppText variant="bodyMedium" style={styles.subsectionTitle}>
              Bank details
            </AppText>
            <AppText variant="caption" color="textSecondary" style={styles.sectionCopy}>
              Payouts are sent to this bank account after orders are completed.
            </AppText>
            <AppInput tone={SELLER_SETUP_FIELD_TONE} label="Account holder name *" value={form.accountHolderName} onChangeText={(v) => updateField('accountHolderName', v)} onFocus={onFieldFocus} error={fieldErrors.accountHolderName} autoCapitalize="words" />
            <AppInput tone={SELLER_SETUP_FIELD_TONE} label="Account number *" value={form.accountNumber} onChangeText={(v) => updateField('accountNumber', v)} onFocus={onFieldFocus} error={fieldErrors.accountNumber} keyboardType="number-pad" />
            <AppInput tone={SELLER_SETUP_FIELD_TONE} label="Bank name *" value={form.bankName} onChangeText={(v) => updateField('bankName', v)} onFocus={onFieldFocus} error={fieldErrors.bankName} />
            <AppInput tone={SELLER_SETUP_FIELD_TONE} label="SWIFT code" value={form.swiftCode} onChangeText={(v) => updateField('swiftCode', v)} onFocus={onFieldFocus} error={fieldErrors.swiftCode} autoCapitalize="characters" />
            <AppInput tone={SELLER_SETUP_FIELD_TONE} label="IBAN" value={form.ibanNumber} onChangeText={(v) => updateField('ibanNumber', v)} onFocus={onFieldFocus} error={fieldErrors.ibanNumber} autoCapitalize="characters" />
          </>
        );
      }
      case 'sellerPolicies': {
        const form = values as SellerPoliciesFormValues;
        const returnPolicySelectValue = getReturnPolicySelectValue(form.returnPolicyDetails);
        const showCustomReturnDetails =
          form.returnPolicy && isCustomReturnPolicySelection(form.returnPolicyDetails);

        return (
          <>
            <PolicyToggle
              label="Cancellation policy *"
              value={form.cancellationPolicy}
              onChange={(v) => updateField('cancellationPolicy', v)}
              error={fieldErrors.cancellationPolicy}
            />
            <AppText variant="caption" color="textSecondary">
              Enable if you want to provide a cancellation policy for your products or services.
            </AppText>
            {form.cancellationPolicy ? (
              <>
                <SelectField
                  tone={SELLER_SETUP_FIELD_TONE}
                  label="Cancellation window *"
                  value={form.cancellationPolicyTime}
                  options={SELLER_CANCELLATION_TIME_OPTIONS}
                  onChange={(v) => updateField('cancellationPolicyTime', v)}
                  error={fieldErrors.cancellationPolicyTime}
                  modalTitle="Cancellation window"
                />
                <AppText variant="caption" color="textSecondary">
                  Choose the cancellation window (e.g. 24 hours after purchase).
                </AppText>
              </>
            ) : null}
            <PolicyToggle
              label="Return policy *"
              value={form.returnPolicy}
              onChange={(v) => updateField('returnPolicy', v)}
              error={fieldErrors.returnPolicy}
            />
            <AppText variant="caption" color="textSecondary">
              Enable if you want to define a return policy for your products or services.
            </AppText>
            {form.returnPolicy ? (
              <>
                <SelectField
                  tone={SELLER_SETUP_FIELD_TONE}
                  label="Return policy option *"
                  value={returnPolicySelectValue}
                  options={SELLER_RETURN_POLICY_OPTIONS}
                  onChange={(selected) => {
                    if (selected === SELLER_CUSTOM_RETURN_POLICY_VALUE) {
                      updateField('returnPolicyDetails', SELLER_CUSTOM_RETURN_POLICY_VALUE);
                      return;
                    }
                    updateField('returnPolicyDetails', selected);
                  }}
                  error={fieldErrors.returnPolicyDetails && !showCustomReturnDetails ? fieldErrors.returnPolicyDetails : undefined}
                  modalTitle="Return policy"
                />
                <AppText variant="caption" color="textSecondary">
                  Choose a return policy option, or select customized to enter your own details.
                </AppText>
              </>
            ) : null}
            {showCustomReturnDetails ? (
              <AppInput
                tone={SELLER_SETUP_FIELD_TONE}
                label="Custom return policy details *"
                value={
                  form.returnPolicyDetails === SELLER_CUSTOM_RETURN_POLICY_VALUE
                    ? ''
                    : form.returnPolicyDetails
                }
                onChangeText={(v) => updateField('returnPolicyDetails', v)}
                onFocus={onFieldFocus}
                error={fieldErrors.returnPolicyDetails}
                multiline
                numberOfLines={4}
                style={styles.textArea}
                placeholder="Enter your return policy details"
              />
            ) : null}
            <SellerPolicyFaqEditor
              tone={SELLER_SETUP_FIELD_TONE}
              faqList={form.faqList}
              draftQuestion={faqDraftQuestion}
              draftAnswer={faqDraftAnswer}
              onDraftQuestionChange={setFaqDraftQuestion}
              onDraftAnswerChange={setFaqDraftAnswer}
              onDraftFieldFocus={onFieldFocus}
              onAdd={handleAddFaq}
              onRemove={handleRemoveFaq}
              error={faqError}
            />
          </>
        );
      }
      case 'currency': {
        const form = values as CurrencyFormValues;
        return (
          <>
            <SelectField
              tone={SELLER_SETUP_FIELD_TONE}
              label="Store currency *"
              value={form.currency}
              options={shippingCurrencyOptions}
              searchable
              searchPlaceholder="Search currencies"
              onChange={(v) => updateField('currency', v)}
              error={fieldErrors.currency}
            />
            <AppText variant="caption" color="textSecondary">
              For full shipping method and rate configuration, use Account → Shipping.
            </AppText>
          </>
        );
      }
      default:
        return null;
    }
  };

  return (
    <>
    <KeyboardAwareFormScreen
      scrollRef={scrollRef}
      formControls={formControls}
      contentContainerStyle={styles.content}
    >
      <AppCard variant="flat">
        <AppText variant="bodyMedium" style={styles.sectionTitle}>
          {getSectionTitle(section)}
        </AppText>
        <View style={styles.form}>{renderForm()}</View>
      </AppCard>

      {saveError ? <ErrorState message={saveError} style={styles.footerBanner} /> : null}
      {saveSuccessMessage ? (
        <AppCard variant="flat" style={styles.successBanner}>
          <AppText variant="bodySmall" color="success">
            {saveSuccessMessage}
          </AppText>
        </AppCard>
      ) : null}
      <AppButton
        label={isSaving ? 'Saving...' : 'Save'}
        loading={isSaving}
        onPress={() => void handleSave()}
        fullWidth
      />
      {fromAccount ? null : (
        <AppButton
          label="All Setup Steps"
          variant="outline"
          onPress={() => navigation.navigate('SellerSetup')}
          fullWidth
        />
      )}
    </KeyboardAwareFormScreen>

    <ImageUploadSourceSheet {...imageUploadSheetProps} />
    {emailCodesSheet}
    </>
  );
}

function PolicyToggle({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
  error?: string;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleCopy}>
        <AppText variant="bodyMedium">{label}</AppText>
        {error ? (
          <AppText variant="caption" color="error">
            {error}
          </AppText>
        ) : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primarySoft, false: colors.borderStrong }} thumbColor={value ? colors.primary : colors.surfaceWhite} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  sectionTitle: { color: colors.textPrimary, fontWeight: '700', marginBottom: spacing.md },
  subsectionTitle: { color: colors.textPrimary, fontWeight: '700', marginBottom: spacing.sm },
  sectionCopy: { lineHeight: 20, marginBottom: spacing.sm },
  form: { gap: spacing.md },
  imageSection: {
    gap: spacing.lg,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    marginBottom: spacing.sm,
  },
  textArea: {
    minHeight: 112,
    textAlignVertical: 'top',
  },
  footerBanner: {
    alignSelf: 'stretch',
    marginHorizontal: 0,
    marginTop: 0,
    marginBottom: 0,
  },
  successBanner: { backgroundColor: colors.successBg, borderColor: colors.successSoft },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  toggleCopy: { flex: 1, gap: 2 },
});
