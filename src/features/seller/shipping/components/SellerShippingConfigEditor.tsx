import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { SelectOptionsSheet } from '../../../../components/forms/SelectOptionsSheet';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { AppButton } from '../../../../components/ui/AppButton';
import { AppCard } from '../../../../components/ui/AppCard';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import type { SellerProfile } from '../../types/sellerProfile';
import { useShippingCurrencyOptions } from '../hooks/useShippingCurrencyOptions';
import { resolveShippingCurrencyLabel } from '../utils/sellerShippingMappers';
import { ShippingRegionSection } from './ShippingRegionSection';
import type { SellerShippingFormState } from '../types/sellerShipping';

export interface SellerShippingConfigEditorProps {
  title?: string;
  profile: SellerProfile | null;
  form: SellerShippingFormState;
  isSaving: boolean;
  saveError: string | null;
  saveSuccessMessage: string | null;
  contentContainerStyle?: StyleProp<ViewStyle>;
  onUpdateForm: (updater: (current: SellerShippingFormState) => SellerShippingFormState) => void;
  onChangeCurrency: (currency: string) => Promise<void>;
  onShopAddressSaved: (address: Partial<SellerProfile>) => void;
  onSave: () => Promise<boolean | null>;
  onClearSaveError: () => void;
}

export function SellerShippingConfigEditor({
  title = 'Shipping',
  profile,
  form,
  isSaving,
  saveError,
  saveSuccessMessage,
  contentContainerStyle,
  onUpdateForm,
  onChangeCurrency,
  onShopAddressSaved,
  onSave,
  onClearSaveError,
}: SellerShippingConfigEditorProps) {
  const [currencyPickerVisible, setCurrencyPickerVisible] = useState(false);
  const { options: currencyOptions } = useShippingCurrencyOptions(form.currency);

  const selectedCurrencyLabel = resolveShippingCurrencyLabel(form.currency, currencyOptions);

  return (
    <>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, contentContainerStyle]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View>
          <AppText variant="h2">{title}</AppText>
          <AppText variant="bodySmall" color="textSecondary">
            Turn on at least one way for domestic and one for international orders. With both on, buyers choose at checkout.
          </AppText>
        </View>

        <ShippingRegionSection
          title="Domestic Shipping"
          note="Orders inside your country"
          scope="domestic"
          currency={form.currency}
          countryCode={profile?.countryCode}
          profile={profile}
          region={form.domestic}
          onShopAddressSaved={onShopAddressSaved}
          onChange={(domestic) => onUpdateForm((current) => ({ ...current, domestic }))}
        />

        <ShippingRegionSection
          title="International Shipping"
          note="Orders to other countries"
          scope="international"
          currency={form.currency}
          countryCode={profile?.countryCode}
          region={form.international}
          onChange={(international) => onUpdateForm((current) => ({ ...current, international }))}
        />

        <AppCard variant="flat" style={styles.currency}>
          <View>
            <AppText variant="h3">Currency</AppText>
            <AppText variant="bodySmall" color="textSecondary">
              Delivery prices are entered in this currency
            </AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => setCurrencyPickerVisible(true)}
            style={({ pressed }) => [styles.currencyRow, pressed && styles.pressed]}
          >
            <AppText variant="bodyMedium">{selectedCurrencyLabel}</AppText>
            <Ionicons name="chevron-down" size={18} color={colors.primary} />
          </Pressable>
        </AppCard>

        {saveError ? (
          <ErrorState message={saveError} style={styles.banner} onAction={onClearSaveError} />
        ) : null}
        {saveSuccessMessage ? (
          <AppCard variant="flat" style={styles.successBanner}>
            <AppText variant="bodySmall" color="success">
              {saveSuccessMessage}
            </AppText>
          </AppCard>
        ) : null}

        <AppButton label={isSaving ? 'Saving...' : 'Save Changes'} loading={isSaving} onPress={() => void onSave()} />
      </ScrollView>

      <SelectOptionsSheet
        visible={currencyPickerVisible}
        title="Store currency"
        options={currencyOptions}
        value={form.currency}
        searchable
        searchPlaceholder="Search currencies"
        emptyLabel="No currencies available"
        onSelect={(currency) => {
          void onChangeCurrency(currency);
        }}
        onClose={() => setCurrencyPickerVisible(false)}
      />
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
  currency: { gap: spacing.md },
  currencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: 48,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.fieldOutline,
    backgroundColor: colors.inputBackground,
  },
  banner: {
    alignSelf: 'stretch',
    marginHorizontal: 0,
  },
  successBanner: {
    borderColor: colors.success,
  },
  pressed: {
    opacity: 0.85,
  },
});
