import { useRef, useState } from 'react';
import {
  Alert,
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
import { hasShopAddress } from '../utils/sellerDeliveryUtils';
import { ShippingRegionSection } from './ShippingRegionSection';
import { ShopAddressCard } from './ShopAddressCard';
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
  /** Opens the shop's address, as in My Account. */
  onEditAddress: () => void;
  forAdmin?: boolean;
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
  onEditAddress,
  forAdmin = false,
  onSave,
  onClearSaveError,
}: SellerShippingConfigEditorProps) {
  const [currencyPickerVisible, setCurrencyPickerVisible] = useState(false);
  const [addressNeeded, setAddressNeeded] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  /** Nothing can be turned on before the shop has an address: the card at the top says so. */
  const withAddress = (turnOn: () => void) => {
    if (hasShopAddress(profile)) {
      turnOn();
      return;
    }
    setAddressNeeded(true);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };
  const { options: currencyOptions } = useShippingCurrencyOptions(form.currency);

  const selectedCurrencyLabel = resolveShippingCurrencyLabel(form.currency, currencyOptions);

  return (
    <>
      <ScrollView
        ref={scrollRef}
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

        <ShopAddressCard profile={profile} needed={addressNeeded} forAdmin={forAdmin} onEdit={onEditAddress} />

        <ShippingRegionSection
          title="Domestic Shipping"
          note="Orders inside your country"
          scope="domestic"
          currency={form.currency}
          countryCode={profile?.countryCode}
          profile={profile}
          region={form.domestic}
          withAddress={withAddress}
          onChange={(domestic) => onUpdateForm((current) => ({ ...current, domestic }))}
        />

        <ShippingRegionSection
          title="International Shipping"
          note="Orders to other countries"
          scope="international"
          currency={form.currency}
          countryCode={profile?.countryCode}
          region={form.international}
          withAddress={withAddress}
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
          if (currency === form.currency) return;
          void onChangeCurrency(currency);
          // As on the website: prices typed for the old currency need a look. After the sheet has
          // closed: iOS drops an alert shown while a modal is going away.
          setTimeout(() => {
            Alert.alert(
              'Check Your Prices',
              'You changed the currency. Check that the Seller Delivery prices are right in the new currency, then save.',
              [{ text: 'OK' }],
            );
          }, 400);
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
