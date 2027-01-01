import { useCallback } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KeyboardAwareFormScreen } from '../../../../components/forms';

import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { AppButton } from '../../../../components/ui/AppButton';
import { AppCard } from '../../../../components/ui/AppCard';
import { ImageUploadSourceSheet } from '../../../../components/ui/ImageUploadSourceSheet';
import { colors, spacing } from '../../../../design-system';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import { useSellerSetupImageUpload } from '../../../seller/hooks/useSellerSetupImageUpload';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { AdminSellerSectionEditForm, type AdminSellerSectionEditFormProps } from '../components/AdminSellerSectionEditForm';
import { AdminSellerPayout } from '../components/AdminSellerPayout';
import { useAdminSellerDetail } from '../hooks/useAdminSellerDetail';
import { useAdminSellerSectionSave } from '../hooks/useAdminSellerSectionSave';
import { getAdminSellerSectionTitle } from '../utils/adminSellerSectionForms';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminSellerSectionEdit'>;

export function AdminSellerSectionEditScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { sellerId, sectionId, initialSeller } = route.params;
  const returnTo = authReturnTo.adminSellerSectionEdit(sellerId, sectionId, initialSeller);
  const { isAuthorized } = useRequireAdmin(returnTo);
  const sectionTitle = getAdminSellerSectionTitle(sectionId);

  const { seller, syncSessionPatch, applySellerUpdate } = useAdminSellerDetail(
    isAuthorized ? sellerId : undefined,
    initialSeller,
  );

  const displaySeller = seller ?? initialSeller;

  const {
    values,
    fieldErrors,
    isDirty,
    isSaving,
    saveError,
    updateField,
    updateValues,
    updateRegion,
    saveSection,
    clearSaveError,
  } = useAdminSellerSectionSave(sectionId, isAuthorized ? sellerId : undefined, displaySeller);

  const { isUploading, uploadingKind, uploadError, uploadErrorKind, pickAndUpload, imageUploadSheetProps } =
    useSellerSetupImageUpload();

  useFocusEffect(
    useCallback(() => {
      syncSessionPatch();
    }, [syncSessionPatch]),
  );

  const handleSave = useCallback(async () => {
    clearSaveError();
    const updatedSeller = await saveSection();
    if (!updatedSeller) {
      return;
    }

    applySellerUpdate(updatedSeller);

    Alert.alert('Saved', `${sectionTitle} updated successfully.`, [
      { text: 'OK', onPress: () => navigation.goBack() },
    ]);
  }, [applySellerUpdate, clearSaveError, navigation, saveSection, sectionTitle]);

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  const sectionFormProps = {
    sectionId,
    values,
    fieldErrors,
    seller: displaySeller,
    isUploading,
    uploadingKind,
    uploadError,
    uploadErrorKind,
    onFieldChange: updateField,
    onAddressChange: (selection: {
      country: string;
      countryCode: string;
      state: string;
      stateCode: string;
    }) => updateRegion(selection),
    onAddressSelect: updateValues,
    onPickImage: pickAndUpload,
  } as AdminSellerSectionEditFormProps;

  const form = (
    <>
      <AppCard>
        <AdminSellerSectionEditForm {...sectionFormProps} />
      </AppCard>

      {saveError ? (
        <ErrorState message={saveError} onAction={clearSaveError} style={styles.inlineError} />
      ) : null}

      <AppButton
        label={isSaving ? 'Saving...' : `Save ${sectionTitle.toLowerCase()}`}
        onPress={() => void handleSave()}
        loading={isSaving}
        disabled={!isDirty || isSaving || isUploading}
      />
    </>
  );

  return (
    <>
    <KeyboardAwareFormScreen contentContainerStyle={styles.content}>
      {sectionId === 'payment-information' ? (
        <AdminSellerPayout sellerId={sellerId} seller={displaySeller}>{form}</AdminSellerPayout>
      ) : (
        form
      )}
    </KeyboardAwareFormScreen>

    <ImageUploadSourceSheet {...imageUploadSheetProps} />
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  inlineError: {
    alignSelf: 'stretch',
    marginHorizontal: 0,
  },
});
