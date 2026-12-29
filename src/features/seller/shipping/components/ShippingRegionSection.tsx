import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppCard } from '../../../../components/ui/AppCard';
import { AppText } from '../../../../components/ui/AppText';
import { colors, spacing } from '../../../../design-system';
import type { SellerProfile } from '../../types/sellerProfile';
import {
  canEnableDomesticAfomaShipping,
  type ShippingRegionFormState,
  type ShippingScope,
} from '../types/sellerShipping';
import { sellerDeliverySummary } from '../utils/sellerDeliveryUtils';
import { applyInternationalAfomaToggle } from '../utils/sellerShippingMappers';
import { InternationalDeliverySheet } from './InternationalDeliverySheet';
import { SellerDeliverySheet } from './SellerDeliverySheet';
import { ShippingMethodRow } from './ShippingMethodRow';

export interface ShippingRegionSectionProps {
  title: string;
  note: string;
  scope: ShippingScope;
  currency: string;
  countryCode?: string;
  profile?: SellerProfile | null;
  region: ShippingRegionFormState;
  /** Runs `turnOn`, or points at the shop address when there is none. */
  withAddress: (turnOn: () => void) => void;
  onChange: (region: ShippingRegionFormState) => void;
}

/**
 * AFOMA Shipping and Seller Delivery can both be on; buyers choose at checkout.
 * Seller Delivery replaces flat rate and hand delivery.
 */
export function ShippingRegionSection({
  title,
  note,
  scope,
  currency,
  countryCode,
  profile,
  region,
  withAddress,
  onChange,
}: ShippingRegionSectionProps) {
  const [wizardVisible, setWizardVisible] = useState(false);
  const openWizard = () => setWizardVisible(true);

  const afomaDomesticAllowed =
    scope === 'domestic' ? canEnableDomesticAfomaShipping(countryCode) : true;
  // The flag alone is on, as on the website; save asks to finish a setup without options.
  const sellerDeliveryOn = region.seller_delivery;
  // International AFOMA Shipping can't be on with the older flat rate or hand delivery (web ShippingMethods).
  const olderFlatRate = scope === 'international' && (region.flat_rate || region.hand_delivery);
  const afomaSubtitle = !afomaDomesticAllowed
    ? 'Not available in your country yet'
    : olderFlatRate
      ? 'Not possible with your older flat rate. Set up Seller Delivery to replace it.'
      : 'Couriers collect the order and deliver it';

  const saveSellerDelivery = (options: NonNullable<ShippingRegionFormState['seller_delivery_options']>) => {
    onChange({
      ...region,
      seller_delivery: true,
      seller_delivery_options: options,
      // Seller Delivery replaces the legacy methods.
      flat_rate: false,
      hand_delivery: false,
    });
  };

  return (
    <AppCard variant="flat" style={styles.section}>
      <View>
        <AppText variant="h3">{title}</AppText>
        <AppText variant="bodySmall" color="textSecondary">
          {note}
        </AppText>
      </View>

      <ShippingMethodRow
        icon="car-outline"
        label="AFOMA Shipping"
        subtitle={afomaSubtitle}
        enabled={region.afoma_shipping && afomaDomesticAllowed}
        disabled={!afomaDomesticAllowed || (olderFlatRate && !region.afoma_shipping)}
        onToggle={(enabled) => {
          const change = () =>
            onChange(
              scope === 'international'
                ? applyInternationalAfomaToggle(region, enabled)
                : { ...region, afoma_shipping: enabled },
            );
          if (enabled) withAddress(change);
          else change();
        }}
      />

      <ShippingMethodRow
        icon="bicycle-outline"
        label="Seller Delivery"
        subtitle={
          scope === 'domestic'
            ? 'You deliver, at AFOMA prices or your own'
            : 'You ship to the countries you choose, at your own prices'
        }
        enabled={sellerDeliveryOn}
        onToggle={(enabled) =>
          enabled ? withAddress(openWizard) : onChange({ ...region, seller_delivery: false })
        }
      >
        {sellerDeliveryOn ? (
          <>
            <AppText variant="bodySmall" style={styles.summary}>
              {sellerDeliverySummary(region.seller_delivery_options, scope, currency)}
            </AppText>
            <AppButton label="Edit" variant="outline" onPress={() => withAddress(openWizard)} />
          </>
        ) : null}
      </ShippingMethodRow>

      {scope === 'domestic' && !sellerDeliveryOn ? (
        <>
          <AppText variant="bodySmall">
            <AppText variant="bodySmall" style={styles.bold}>
              We recommend Seller Delivery too.
            </AppText>
            {" Where AFOMA Shipping can't reach a buyer, it is the only way they can still order."}
          </AppText>
          <AppButton label="Set Up Seller Delivery" variant="outline" onPress={() => withAddress(openWizard)} />
        </>
      ) : null}

      {scope === 'domestic' ? (
        <SellerDeliverySheet
          visible={wizardVisible}
          currency={currency}
          profile={profile ?? null}
          initialOptions={region.seller_delivery_options}
          afomaShipping={region.afoma_shipping}
          onClose={() => setWizardVisible(false)}
          onSave={saveSellerDelivery}
        />
      ) : (
        <InternationalDeliverySheet
          visible={wizardVisible}
          currency={currency}
          sellerCountryCode={countryCode}
          afomaShipping={region.afoma_shipping}
          initialOptions={region.seller_delivery_options}
          onClose={() => setWizardVisible(false)}
          onSave={saveSellerDelivery}
        />
      )}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  summary: { flex: 1, color: colors.textPrimary, fontWeight: '600' },
  bold: { fontWeight: '700' },
});
