import { AddressAutocompleteInput } from '../../../../components/forms/AddressAutocompleteInput';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { CountryStateFields, SelectField } from '../../../../components/forms';
import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import { createCountryStateSelection } from '../../../../utils/regionOptions';
import { SellerPolicyFaqEditor } from '../../../seller/components/SellerPolicyFaqEditor';
import { SellerSetupImageField } from '../../../seller/components/SellerSetupImageField';
import type { SellerSetupImageKind } from '../../../seller/hooks/useSellerSetupImageUpload';
import { spacing } from '../../../../design-system';
import type { AdminEditableSellerSectionId, AdminSellerListItem } from '../types/adminSellerManagement';
import type {
  AdminSellerAddressFormValues,
  AdminSellerPaymentFormValues,
  AdminSellerPoliciesFormValues,
  AdminSellerSectionFormValues,
  AdminSellerShopDetailsFormValues,
} from '../types/adminSellerSections';
import {
  ADMIN_CANCELLATION_TIME_OPTIONS,
  ADMIN_RETURN_POLICY_OPTIONS,
} from '../utils/adminSellerSectionForms';

export type AdminSellerSectionEditFormProps = {
  fieldErrors: Record<string, string>;
  seller?: AdminSellerListItem | null;
  isUploading: boolean;
  uploadingKind: SellerSetupImageKind | null;
  uploadError: string | null;
  uploadErrorKind: SellerSetupImageKind | null;
  onFieldChange: (key: string, value: unknown) => void;
  onAddressChange: (selection: {
    country: string;
    countryCode: string;
    state: string;
    stateCode: string;
  }) => void;
  onAddressSelect: (patch: Partial<AdminSellerAddressFormValues>) => void;
  onPickImage: (kind: SellerSetupImageKind) => Promise<string | null>;
} & (
  | { sectionId: 'address'; values: AdminSellerAddressFormValues }
  | { sectionId: 'shop-details'; values: AdminSellerShopDetailsFormValues }
  | { sectionId: 'payment-information'; values: AdminSellerPaymentFormValues }
  | { sectionId: 'shop-policies'; values: AdminSellerPoliciesFormValues }
);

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
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
}

export function AdminSellerSectionEditForm({
  sectionId,
  values,
  fieldErrors,
  seller,
  isUploading,
  uploadingKind,
  uploadError,
  uploadErrorKind,
  onFieldChange,
  onAddressChange,
  onAddressSelect,
  onPickImage,
}: AdminSellerSectionEditFormProps) {
  const [faqDraftQuestion, setFaqDraftQuestion] = useState('');
  const [faqDraftAnswer, setFaqDraftAnswer] = useState('');
  const [faqError, setFaqError] = useState<string | null>(null);

  switch (sectionId) {
    case 'address': {
      const form = values;
      return (
        <View style={styles.form}>
          <CountryStateFields
            tone="surface"
            value={createCountryStateSelection(form.country, form.state, {
              countryCode: form.countryCode,
              stateCode: form.stateCode,
            })}
            onChange={(selection) =>
              onAddressChange({
                country: selection.country,
                countryCode: selection.countryCode,
                state: selection.state,
                stateCode: selection.stateCode,
              })
            }
            countryError={fieldErrors.country}
            stateError={fieldErrors.state}
            required
          />
          <AppInput
            tone="surface"
            label="City *"
            value={form.city}
            onChangeText={(value) => onFieldChange('city', value)}
            error={fieldErrors.city}
          />
          <AppInput
            tone="surface"
            label="Zip / postal code *"
            value={form.zipCode}
            onChangeText={(value) => onFieldChange('zipCode', value)}
            error={fieldErrors.zipCode}
          />
          <AddressAutocompleteInput
            countryCode={form.countryCode}
            onSelectAddress={({ postalCode, ...address }) => onAddressSelect({ ...address, zipCode: postalCode })}
            tone="surface"
            label="Street address *"
            value={form.streetAddress}
            onChangeText={(value) => onFieldChange('streetAddress', value)}
            error={fieldErrors.streetAddress}
            multiline
            numberOfLines={2}
          />
        </View>
      );
    }
    case 'shop-details': {
      const form = values;

      const handleImagePick = async (kind: SellerSetupImageKind) => {
        const imageUrl = await onPickImage(kind);
        if (!imageUrl) return;
        if (kind === 'profile') onFieldChange('userProfile', imageUrl);
        if (kind === 'banner') onFieldChange('storeBanner', imageUrl);
        if (kind === 'logo') onFieldChange('storeLogo', imageUrl);
      };

      return (
        <View style={styles.form}>
          <SellerSetupImageField
            label="Profile image"
            kind="profile"
            imageUrl={form.userProfile || seller?.userProfile}
            isUploading={uploadingKind === 'profile'}
            disabled={isUploading}
            error={uploadErrorKind === 'profile' ? uploadError : null}
            onPick={handleImagePick}
          />
          <SellerSetupImageField
            label="Store banner"
            kind="banner"
            imageUrl={form.storeBanner || seller?.storeBanner}
            isUploading={uploadingKind === 'banner'}
            disabled={isUploading}
            error={uploadErrorKind === 'banner' ? uploadError : null}
            onPick={handleImagePick}
          />
          <SellerSetupImageField
            label="Store logo"
            kind="logo"
            imageUrl={form.storeLogo || seller?.storeLogo}
            isUploading={uploadingKind === 'logo'}
            disabled={isUploading}
            error={uploadErrorKind === 'logo' ? uploadError : null}
            onPick={handleImagePick}
          />
          <AppInput
            tone="surface"
            label="Shop title"
            value={form.storeTitle}
            onChangeText={(value) => onFieldChange('storeTitle', value)}
          />
          <AppInput
            tone="surface"
            label="Shop description"
            value={form.storeDesc}
            onChangeText={(value) => onFieldChange('storeDesc', value)}
            multiline
            numberOfLines={4}
          />
          <AppInput
            tone="surface"
            label="Twitter URL"
            value={form.twitter}
            onChangeText={(value) => onFieldChange('twitter', value)}
            autoCapitalize="none"
          />
          <AppInput
            tone="surface"
            label="Facebook URL"
            value={form.facebook}
            onChangeText={(value) => onFieldChange('facebook', value)}
            autoCapitalize="none"
          />
          <AppInput
            tone="surface"
            label="Instagram URL"
            value={form.instagram}
            onChangeText={(value) => onFieldChange('instagram', value)}
            autoCapitalize="none"
          />
        </View>
      );
    }
    case 'payment-information': {
      const form = values;
      return (
        <View style={styles.form}>
          <AppInput
            tone="surface"
            label="Account holder name *"
            value={form.accountHolderName}
            onChangeText={(value) => onFieldChange('accountHolderName', value)}
            error={fieldErrors.accountHolderName}
          />
          <AppInput
            tone="surface"
            label="Account number *"
            value={form.accountNumber}
            onChangeText={(value) => onFieldChange('accountNumber', value)}
            error={fieldErrors.accountNumber}
            keyboardType="number-pad"
          />
          <AppInput
            tone="surface"
            label="Bank name"
            value={form.bankName}
            onChangeText={(value) => onFieldChange('bankName', value)}
          />
          <AppInput
            tone="surface"
            label="SWIFT code"
            value={form.swiftCode}
            onChangeText={(value) => onFieldChange('swiftCode', value)}
            error={fieldErrors.swiftCode}
            autoCapitalize="characters"
          />
          <AppInput
            tone="surface"
            label="IBAN"
            value={form.ibanNumber}
            onChangeText={(value) => onFieldChange('ibanNumber', value)}
            error={fieldErrors.ibanNumber}
            autoCapitalize="characters"
          />
        </View>
      );
    }
    case 'shop-policies': {
      const form = values;

      const handleAddFaq = () => {
        if (!faqDraftQuestion.trim() || !faqDraftAnswer.trim()) {
          setFaqError('Both question and answer are required.');
          return;
        }

        setFaqError(null);
        onFieldChange('faqList', [
          ...form.faqList,
          { question: faqDraftQuestion.trim(), answer: faqDraftAnswer.trim() },
        ]);
        setFaqDraftQuestion('');
        setFaqDraftAnswer('');
      };

      const handleRemoveFaq = (index: number) => {
        onFieldChange(
          'faqList',
          form.faqList.filter((_, itemIndex) => itemIndex !== index),
        );
      };

      return (
        <View style={styles.form}>
          <PolicyToggle
            label="Cancellation policy"
            value={form.cancellationPolicy}
            onChange={(value) => onFieldChange('cancellationPolicy', value)}
          />
          {form.cancellationPolicy ? (
            <SelectField
              tone="surface"
              label="Cancellation window *"
              value={form.cancellationPolicyTime}
              options={ADMIN_CANCELLATION_TIME_OPTIONS}
              onChange={(value) => onFieldChange('cancellationPolicyTime', value)}
              error={fieldErrors.cancellationPolicyTime}
              modalTitle="Cancellation window"
            />
          ) : null}
          <PolicyToggle
            label="Return policy"
            value={form.returnPolicy}
            onChange={(value) => onFieldChange('returnPolicy', value)}
          />
          {form.returnPolicy ? (
            <SelectField
              tone="surface"
              label="Return policy details *"
              value={form.returnPolicyDetails}
              options={ADMIN_RETURN_POLICY_OPTIONS}
              onChange={(value) => onFieldChange('returnPolicyDetails', value)}
              error={fieldErrors.returnPolicyDetails}
              modalTitle="Return policy"
            />
          ) : null}
          <SellerPolicyFaqEditor
            tone="surface"
            faqList={form.faqList}
            draftQuestion={faqDraftQuestion}
            draftAnswer={faqDraftAnswer}
            onDraftQuestionChange={setFaqDraftQuestion}
            onDraftAnswerChange={setFaqDraftAnswer}
            onAdd={handleAddFaq}
            onRemove={handleRemoveFaq}
            error={faqError}
          />
        </View>
      );
    }
    default:
      return null;
  }
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.md,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  toggleCopy: {
    flex: 1,
    gap: spacing.xs,
  },
});
