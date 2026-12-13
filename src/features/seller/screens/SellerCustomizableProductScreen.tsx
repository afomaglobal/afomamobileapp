import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';

import { ErrorState } from '../../../components/ecommerce/ErrorState';
import {
  KeyboardAwareFormScreen,
  MetaDescriptionInput,
  MetaKeywordsInput,
  MetaTitleInput,
  ProductDescriptionInput,
  ProductNameInput,
  SelectField,
} from '../../../components/forms';
import { AppButton } from '../../../components/ui/AppButton';
import { AppCard } from '../../../components/ui/AppCard';
import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import type { SellerStackParamList } from '../../../app/navigation/sellerTypes';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { useRequireSeller } from '../hooks/useRequireSeller';
import { useSellerProfile } from '../hooks/useSellerProfile';
import { ProductMediaPicker } from '../products/components/ProductMediaPicker';
import { ProductShippingEstimateTrigger } from '../products/components/ProductShippingEstimateTrigger';
import { useCustomizableProductWizard } from '../products/hooks/useCustomizableProductWizard';
import { consumeAdminProductAiPrefill } from '../../admin/product-management/state/adminProductAiPrefill';
import { navigateToSellerProductAiListing } from '../products/utils/sellerProductAiListingNavigation';
import { useSellerProductCategories } from '../products/hooks/useSellerProductCategories';
import { navigateToCustomizableVariations } from '../products/utils/sellerProductNavigation';
import { navigateToIncompleteSellerSetup } from '../products/utils/sellerProductCreationNavigation';
import {
  CUSTOMIZABLE_PRODUCT_MIN_IMAGES,
  CUSTOMIZABLE_WIZARD_STEPS,
} from '../products/utils/productTypeConstants';
import { canSellerCreateProducts } from '../utils/sellerProductGate';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerCustomizableProduct'>;

const RETURN_TO = authReturnTo.sellerProductType();

export function SellerCustomizableProductScreen({ navigation, route }: Props) {
  const productId = route.params?.productId;
  const isEditMode = Boolean(productId);
  const { isAuthorized, sellerId } = useRequireSeller(RETURN_TO);
  const { profile, isLoading: isProfileLoading } = useSellerProfile(isAuthorized ? sellerId : undefined);
  const canCreate = canSellerCreateProducts(profile);
  const wizard = useCustomizableProductWizard(sellerId, productId);

  // Apply the AI listing helper's result when this form is shown (new listing or after Edit with AI).
  useFocusEffect(
    useCallback(() => {
      const prefill = consumeAdminProductAiPrefill('Customizable');
      if (prefill) {
        wizard.applyAiPrefill(prefill);
      }
    }, [wizard.applyAiPrefill]),
  );
  const categories = useSellerProductCategories();
  const [isAddingImage, setIsAddingImage] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (isEditMode || !isAuthorized || isProfileLoading || !profile || canCreate) {
        return;
      }
      navigateToIncompleteSellerSetup(navigation, profile);
    }, [canCreate, isAuthorized, isEditMode, isProfileLoading, navigation, profile]),
  );

  useEffect(() => {
    if (wizard.values.categoryId) {
      void categories.loadSubCategories(wizard.values.categoryId);
    }
  }, [wizard.values.categoryId, categories.loadSubCategories]);

  useEffect(() => {
    if (wizard.values.subCategoryId) {
      void categories.loadChildCategories(wizard.values.subCategoryId);
    }
  }, [wizard.values.subCategoryId, categories.loadChildCategories]);

  const handleSaveAndContinue = async () => {
    const savedId = await wizard.saveProduct();
    if (savedId) {
      navigateToCustomizableVariations(navigation, savedId);
    }
  };

  if (!isAuthorized || (!canCreate && !isEditMode) || wizard.isLoadingProduct) {
    return (
      <View style={styles.centeredState}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (wizard.loadProductError) {
    return (
      <View style={styles.centeredState}>
        <ErrorState message={wizard.loadProductError} onAction={() => navigation.goBack()} />
      </View>
    );
  }

  const renderStep = () => {
    switch (wizard.currentStep.id) {
      case 'basic':
        return (
          <View style={styles.stepContent}>
            <ProductNameInput
              value={wizard.values.productName}
              onChangeText={(text) => wizard.updateField('productName', text)}
              error={wizard.fieldErrors.productName}
            />
            <ProductDescriptionInput
              value={wizard.values.description}
              onChangeText={(text) => wizard.updateField('description', text)}
              error={wizard.fieldErrors.description}
            />
          </View>
        );
      case 'categories':
        return (
          <View style={styles.stepContent}>
            <SelectField tone="surface"
              label="Parent category *"
              value={wizard.values.categoryId}
              options={categories.parentOptions}
              onChange={(value) => {
                wizard.updateField('categoryId', value);
                wizard.updateField('subCategoryId', '');
                wizard.updateField('childCategoryId', '');
              }}
              error={wizard.fieldErrors.categoryId}
              modalTitle="Parent category"
            />
            {wizard.values.categoryId ? (
              <SelectField tone="surface"
                label="Subcategory *"
                value={wizard.values.subCategoryId}
                options={categories.subCategoryOptions}
                onChange={(value) => {
                  wizard.updateField('subCategoryId', value);
                  wizard.updateField('childCategoryId', '');
                }}
                error={wizard.fieldErrors.subCategoryId}
                modalTitle="Subcategory"
              />
            ) : null}
          </View>
        );
      case 'images':
        return (
          <ProductMediaPicker
            images={wizard.images}
            minImages={CUSTOMIZABLE_PRODUCT_MIN_IMAGES}
            error={wizard.fieldErrors.images}
            onAdd={() => {
              setIsAddingImage(true);
              void wizard.addImageFromPicker().finally(() => setIsAddingImage(false));
            }}
            onRemove={wizard.removeImage}
            onMove={wizard.moveImage}
            onAltTextChange={wizard.updateImageAltText}
            isAdding={isAddingImage}
            imageUploadSheetProps={wizard.imageUploadSheetProps}
          />
        );
      case 'shipping':
        return (
          <View style={styles.stepContent}>
            {(['weight', 'length', 'width', 'height', 'dispatchDays'] as const).map((field) => (
              <AppInput tone="surface"
                key={field}
                label={`${field === 'dispatchDays' ? 'Dispatch days' : field.charAt(0).toUpperCase() + field.slice(1)} *`}
                value={wizard.values[field]}
                onChangeText={(text) => wizard.updateField(field, text)}
                keyboardType="decimal-pad"
                error={wizard.fieldErrors[field]}
              />
            ))}
            <ProductShippingEstimateTrigger
              sellerId={sellerId}
              prefill={{
                weight: wizard.values.weight,
                length: wizard.values.length,
                width: wizard.values.width,
                height: wizard.values.height,
                dispatchDays: wizard.values.dispatchDays,
              }}
              price={wizard.values.currencyPrice}
            />
            <View style={styles.switchRow}>
              <AppText variant="bodyMedium">Custom shipping options</AppText>
              <Switch
                value={wizard.values.isCustomShipping}
                onValueChange={(value) => wizard.updateField('isCustomShipping', value)}
              />
            </View>
            {wizard.values.isCustomShipping ? (
              <>
                <View style={styles.switchRow}>
                  <AppText variant="bodyMedium">Free delivery</AppText>
                  <Switch
                    value={wizard.values.freeDelivery}
                    onValueChange={(value) => wizard.updateField('freeDelivery', value)}
                  />
                </View>
                <AppInput tone="surface"
                  label={`Handling fee in ${wizard.values.currency.toUpperCase()} *`}
                  value={wizard.values.handlingFee}
                  onChangeText={(text) => wizard.updateField('handlingFee', text)}
                  keyboardType="decimal-pad"
                  error={wizard.fieldErrors.handlingFee}
                />
                <AppInput tone="surface"
                  label={`Additional cost in ${wizard.values.currency.toUpperCase()}`}
                  value={wizard.values.additionalCost}
                  onChangeText={(text) => wizard.updateField('additionalCost', text)}
                  keyboardType="decimal-pad"
                  error={wizard.fieldErrors.additionalCost}
                />
              </>
            ) : null}
          </View>
        );
      case 'additional':
        return (
          <View style={styles.stepContent}>
            <SelectField tone="surface"
              label="Currency"
              value={wizard.values.currency}
              options={wizard.currencyOptions}
              searchable
              searchPlaceholder="Search currencies"
              disabled={wizard.isLoadingCurrencies}
              modalTitle="Currency"
              onChange={(value) => wizard.updateField('currency', value)}
            />
            <AppInput tone="surface"
              label="Commodity code *"
              value={wizard.values.commodityCode}
              onChangeText={(text) => wizard.updateField('commodityCode', text)}
              placeholder="Enter HS code"
              error={wizard.fieldErrors.commodityCode}
            />
            <MetaTitleInput
              label="Meta title *"
              value={wizard.values.metaTitle}
              onChangeText={(text) => wizard.updateField('metaTitle', text)}
              placeholder="Enter SEO title"
              error={wizard.fieldErrors.metaTitle}
            />
            <MetaKeywordsInput
              label="Meta keywords *"
              value={wizard.values.metaKeywords}
              onChangeText={(text) => wizard.updateField('metaKeywords', text)}
              placeholder="Enter keywords"
              error={wizard.fieldErrors.metaKeywords}
            />
            <MetaDescriptionInput
              label="Meta description *"
              value={wizard.values.metaDesc}
              onChangeText={(text) => wizard.updateField('metaDesc', text)}
              placeholder="Enter SEO description"
              error={wizard.fieldErrors.metaDesc}
            />
            <AppInput tone="surface"
              label="Discount (%) *"
              value={wizard.values.discountCode}
              onChangeText={(text) => wizard.updateField('discountCode', text)}
              placeholder="Enter discount percentage"
              keyboardType="decimal-pad"
              error={wizard.fieldErrors.discountCode}
            />
            <AppText variant="bodySmall" color="textSecondary">
              Save the base product, then configure variations on the next screen.
            </AppText>
            {wizard.saveSuccessMessage ? (
              <AppCard variant="muted">
                <AppText variant="bodySmall" color="success">
                  {wizard.saveSuccessMessage}
                </AppText>
              </AppCard>
            ) : null}
            {wizard.saveError ? (
              <ErrorState message={wizard.saveError} onAction={() => wizard.setSaveError(null)} />
            ) : null}
            <AppButton
              label={wizard.isSaving ? 'Saving...' : 'Save and continue to variations'}
              onPress={() => void handleSaveAndContinue()}
              loading={wizard.isSaving}
              fullWidth
            />
            {wizard.savedProductId ? (
              <AppButton
                label="Open variations"
                variant="outline"
                onPress={() => navigateToCustomizableVariations(navigation, wizard.savedProductId!)}
                fullWidth
              />
            ) : null}
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <>
    <KeyboardAwareFormScreen contentContainerStyle={styles.content}>
        <AppButton
          label={isEditMode ? 'Edit with AI' : 'Generate with AI'}
          variant="outline"
          onPress={() =>
            navigateToSellerProductAiListing(navigation, 'Customizable', { returnToForm: true })
          }
          style={styles.aiButton}
        />
        <View style={styles.progressRow}>
          {CUSTOMIZABLE_WIZARD_STEPS.map((step, index) => (
            <View key={step.id} style={[styles.progressDot, index <= wizard.stepIndex && styles.progressDotActive]} />
          ))}
        </View>
        <AppCard variant="flat">
          <AppText variant="bodyMedium" style={styles.stepTitle}>
            {wizard.currentStep.title}
          </AppText>
          {renderStep()}
        </AppCard>
        <View style={styles.footerActions}>
          {!wizard.isFirstStep ? (
            <AppButton label="Back" variant="outline" onPress={wizard.goBack} style={styles.footerButton} />
          ) : null}
          {!wizard.isLastStep ? (
            <AppButton label="Next" onPress={wizard.goNext} style={styles.footerButton} />
          ) : null}
        </View>
    </KeyboardAwareFormScreen>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg },
  centeredState: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  aiButton: {
    alignSelf: 'flex-end',
  },
  progressRow: { flexDirection: 'row', gap: spacing.xs },
  progressDot: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong },
  progressDotActive: { backgroundColor: colors.primary },
  stepTitle: { fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.lg },
  stepContent: { gap: spacing.md },
  textArea: { minHeight: 120, textAlignVertical: 'top' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footerActions: { flexDirection: 'row', gap: spacing.md },
  footerButton: { flex: 1 },
});
