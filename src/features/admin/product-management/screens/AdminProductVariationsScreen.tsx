import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { ExpandableProductNameText, SelectField } from '../../../../components/forms';
import { AppButton } from '../../../../components/ui/AppButton';
import { AppCard } from '../../../../components/ui/AppCard';
import { AppInput } from '../../../../components/ui/AppInput';
import {
  VariationPackageSpecField,
  VariationPackageSpecSheet,
} from '../../../seller/products/components/VariationPackageSpecSheet';
import { VariationPackageSpecChoice } from '../../../seller/products/components/VariationPackageSpecChoice';
import { variationRowLabel } from '../../../seller/products/hooks/useVariationPackageSpecs';
import { formatPackageSpec } from '../../../products/utils/variationPackageSpecs';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import { useAdminProductVariationsWizard } from '../hooks/useAdminProductVariationsWizard';
import { navigateToAdminProductListAfterVariations } from '../utils/adminProductWriteNavigation';
import { VARIATION_INVENTORY_OPTIONS } from '../../../seller/products/utils/productTypeConstants';
import { formatRemovedAttributesMessage } from '../../../seller/products/utils/variationAttributes';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminProductVariations'>;

const RETURN_TO = authReturnTo.adminProductManagement();

export function AdminProductVariationsScreen({ navigation, route }: Props) {
  const {
    productId,
    sellerId: routeSellerId,
    initialProductName,
    initialImages,
  } = route.params;
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAdmin(RETURN_TO);
  const wizard = useAdminProductVariationsWizard(routeSellerId, productId, {
    productName: initialProductName,
    images: initialImages,
  });
  const [packageSpecRowId, setPackageSpecRowId] = useState<string | null>(null);
  const { planToggleAttribute, applyAttributeSelection, refreshAttributes } = wizard;

  useFocusEffect(
    useCallback(() => {
      if (isAuthorized) {
        void refreshAttributes();
      }
    }, [isAuthorized, refreshAttributes]),
  );

  const handleSave = useCallback(async () => {
    await wizard.saveVariations();
  }, [wizard]);

  const handleDone = useCallback(async () => {
    const saved = await wizard.saveVariations();
    if (saved) {
      navigateToAdminProductListAfterVariations(navigation);
    }
  }, [navigation, wizard]);

  const handleToggleAttribute = useCallback(
    (attribute: string) => {
      const plan = planToggleAttribute(attribute);

      if (plan.isDeselecting && plan.removedAttributesWithData.length > 0) {
        Alert.alert(
          'Remove attribute?',
          formatRemovedAttributesMessage(plan.removedAttributesWithData),
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Continue',
              style: 'destructive',
              onPress: () => applyAttributeSelection(plan.nextSelectedAttributes),
            },
          ],
        );
        return;
      }

      applyAttributeSelection(plan.nextSelectedAttributes);
    },
    [applyAttributeSelection, planToggleAttribute],
  );

  if (!isAuthorized) {
    return (
      <View style={styles.centeredState}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (wizard.isLoading || !wizard.isHydrated) {
    return (
      <View style={styles.centeredState}>
        <ActivityIndicator size="large" color={colors.primary} />
        <AppText variant="bodySmall" color="textSecondary">
          Loading variations...
        </AppText>
      </View>
    );
  }

  if (wizard.loadError) {
    return (
      <View style={styles.centeredState}>
        <ErrorState
          message={wizard.loadError}
          onAction={() => void wizard.reloadVariations()}
        />
      </View>
    );
  }

  const hasAvailableAttributes = wizard.availableAttributes.length > 0;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <ExpandableProductNameText
        value={wizard.productName}
        emptyLabel="Product variations"
        variant="bodyMedium"
        color="textPrimary"
        layout="stacked"
      />
      <AppText variant="bodySmall" color="textSecondary">
        Select attributes, then add variation rows. Saving variations does not change approval or
        storefront visibility.
      </AppText>

      <AppCard variant="flat">
        <AppText variant="bodyMedium" style={styles.sectionTitle}>
          Attributes
        </AppText>

        {hasAvailableAttributes ? (
          <View style={styles.chipRow}>
            {wizard.availableAttributes.map((attribute) => {
              const selected = wizard.selectedAttributes.includes(attribute);
              return (
                <Pressable
                  key={attribute}
                  accessibilityRole="button"
                  onPress={() => handleToggleAttribute(attribute)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <AppText variant="caption" color={selected ? 'primary' : 'textSecondary'}>
                    {attribute}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <EmptyState
            title="No seller attributes yet"
            message="This seller has no global attributes. Attributes must be configured from the seller account before variations can be built."
            style={styles.attributesEmptyState}
          />
        )}
      </AppCard>

      {hasAvailableAttributes ? (
        <>
          <AppButton label="Add Variation" variant="outline" onPress={wizard.addRow} />

          <VariationPackageSpecChoice
            sameForAll={wizard.packageSpecs.sameForAll}
            onChangeSameForAll={(value) => wizard.packageSpecs.setSameForAll(value, wizard.rows)}
            spec={wizard.packageSpecs.sharedSpec}
            errors={wizard.packageSpecs.sharedErrors}
            onChangeField={wizard.packageSpecs.setSharedField}
            sellerId={wizard.resolvedSellerId}
            dispatchDays={wizard.packageSpecs.dispatchDays}
          />

          {wizard.rows.map((row, index) => (
            <AppCard key={row.id} variant="flat" style={styles.rowCard}>
              <AppText variant="bodyMedium" style={styles.rowTitle}>
                Variation {index + 1}
              </AppText>

              {wizard.selectedAttributes.map((attribute) => (
                <AppInput tone="surface"
                  key={`${row.id}-${attribute}`}
                  label={`${attribute} *`}
                  value={row[attribute] ?? ''}
                  onChangeText={(text) => wizard.updateRowField(row.id, attribute, text)}
                  error={wizard.rowErrors[index]?.[attribute]}
                />
              ))}

              <SelectField tone="surface"
                label="Inventory *"
                value={row.inventory}
                options={VARIATION_INVENTORY_OPTIONS.map((option) => ({
                  label: option.label,
                  value: option.value,
                }))}
                onChange={(value) => wizard.updateRowField(row.id, 'inventory', value)}
                error={wizard.rowErrors[index]?.inventory}
                modalTitle="Inventory"
              />

              <AppInput tone="surface"
                label="Quantity"
                value={row.quantity}
                onChangeText={(text) => wizard.updateRowField(row.id, 'quantity', text)}
                keyboardType="number-pad"
                editable={row.inventory === 'In Stock'}
                error={wizard.rowErrors[index]?.quantity}
              />

              <AppInput tone="surface"
                label="Price (CAD) *"
                value={row.price}
                onChangeText={(text) => wizard.updateRowField(row.id, 'price', text)}
                keyboardType="decimal-pad"
                error={wizard.rowErrors[index]?.price}
              />

              {wizard.hasCurrency ? (
                <AppInput tone="surface"
                  label="Price in selected currency *"
                  value={row.currencyPrice}
                  onChangeText={(text) => wizard.updateRowField(row.id, 'currencyPrice', text)}
                  keyboardType="decimal-pad"
                  error={wizard.rowErrors[index]?.currencyPrice}
                />
              ) : null}

              {wizard.imageOptions.length > 0 ? (
                <SelectField tone="surface"
                  label="Image *"
                  value={row.image}
                  options={wizard.imageOptions}
                  onChange={(value) => wizard.updateRowField(row.id, 'image', value)}
                  error={wizard.rowErrors[index]?.image}
                  modalTitle="Variation image"
                />
              ) : null}

              {!wizard.packageSpecs.sameForAll ? (
                <VariationPackageSpecField
                  summary={formatPackageSpec(wizard.packageSpecs.specFor(row.id))}
                  error={wizard.rowErrors[index]?.packageSpec}
                  onPress={() => setPackageSpecRowId(row.id)}
                />
              ) : null}

              <AppButton label="Remove Variation" variant="outline" onPress={() => wizard.removeRow(row.id)} />
            </AppCard>
          ))}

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
            label={wizard.isSaving ? 'Saving...' : 'Save variations'}
            onPress={() => void handleSave()}
            loading={wizard.isSaving}
            fullWidth
          />

          <AppButton
            label="Done"
            variant="outline"
            onPress={() => void handleDone()}
            loading={wizard.isSaving}
            fullWidth
          />
        </>
      ) : null}
      <VariationPackageSpecSheet
        visible={packageSpecRowId !== null && wizard.rows.some((row) => row.id === packageSpecRowId)}
        variationLabel={variationRowLabel(
          wizard.rows.find((row) => row.id === packageSpecRowId),
          wizard.selectedAttributes,
        )}
        spec={packageSpecRowId ? wizard.packageSpecs.specFor(packageSpecRowId) : undefined}
        onClose={() => setPackageSpecRowId(null)}
        onSave={(spec) => {
          if (packageSpecRowId) {
            wizard.packageSpecs.setRowSpec(packageSpecRowId, spec);
          }
          setPackageSpecRowId(null);
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    gap: spacing.sm,
  },
  title: { fontWeight: '700', color: colors.textPrimary },
  sectionTitle: { fontWeight: '700', marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.surface,
  },
  chipSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceMuted,
  },
  attributesEmptyState: {
    marginTop: spacing.sm,
  },
  rowCard: { gap: spacing.sm },
  rowTitle: { fontWeight: '700' },
});
