import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../../components/ui/AppText';
import { colors, spacing } from '../../../../design-system';
import type { SellerProfile } from '../../types/sellerProfile';
import {
  AFOMA_DOMESTIC_SHIPPING_COUNTRIES,
  type ShippingRegionFormState,
  type ShippingScope,
} from '../types/sellerShipping';
import { applyInternationalAfomaToggle } from '../utils/sellerShippingMappers';
import { InternationalDeliverySheet } from './InternationalDeliverySheet';
import { Notice } from './SellerDeliveryParts';
import { SellerDeliverySheet } from './SellerDeliverySheet';
import { ShippingMethodRow } from './ShippingMethodRow';

/** Method icon (40) + gap (spacing.md), so secondary text lines up with the labels. */
const TEXT_INDENT = 40 + spacing.md;

export interface ShippingRegionSectionProps {
  title: string;
  scope: ShippingScope;
  currency: string;
  countryCode?: string;
  profile?: SellerProfile | null;
  region: ShippingRegionFormState;
  onChange: (region: ShippingRegionFormState) => void;
}

/**
 * AFOMA Shipping and Seller Delivery can both be on; buyers choose at checkout.
 * Seller Delivery replaces flat rate and hand delivery.
 */
export function ShippingRegionSection({
  title,
  scope,
  currency,
  countryCode,
  profile,
  region,
  onChange,
}: ShippingRegionSectionProps) {
  const [wizardVisible, setWizardVisible] = useState(false);

  const normalizedCountry = countryCode?.trim().toUpperCase();
  const afomaDomesticAllowed =
    scope === 'domestic'
      ? !normalizedCountry ||
        (AFOMA_DOMESTIC_SHIPPING_COUNTRIES as readonly string[]).includes(normalizedCountry)
      : true;
  const sellerDeliveryOn = region.seller_delivery && Boolean(region.seller_delivery_options);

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
    <View style={styles.section}>
      <AppText variant="bodyMedium" style={styles.sectionTitle}>
        {title}
      </AppText>
      <View style={styles.divider} />

      <ShippingMethodRow
        icon="car-outline"
        label="AFOMA Shipping"
        subtitle={
          scope === 'domestic'
            ? afomaDomesticAllowed
              ? 'Available for CA / US sellers'
              : 'Available for CA / US sellers only'
            : 'Platform-managed international shipping'
        }
        mode="toggle"
        enabled={region.afoma_shipping}
        disabled={scope === 'domestic' ? !afomaDomesticAllowed : false}
        onToggle={(enabled) => {
          if (scope === 'international') {
            onChange(applyInternationalAfomaToggle(region, enabled));
            return;
          }

          onChange({ ...region, afoma_shipping: enabled });
        }}
      />

      <ShippingMethodRow
        icon="bicycle-outline"
        label="Seller Delivery"
        subtitle={
          scope === 'domestic'
            ? 'You deliver. Price by distance or a flat rate.'
            : 'You ship by country. Price flat or by weight.'
        }
        mode="navigate"
        onPress={() => setWizardVisible(true)}
        showDivider={false}
      />

      {sellerDeliveryOn ? (
        <>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => onChange({ ...region, seller_delivery: false })}
            style={styles.turnOff}
          >
            <AppText variant="bodySmall" color="error" style={styles.turnOffLabel}>
              Turn off Seller Delivery
            </AppText>
          </Pressable>
          <View style={styles.footerDivider} />
        </>
      ) : null}

      {scope === 'domestic' && !sellerDeliveryOn ? (
        <View style={styles.warning}>
          <Notice tone="warning" title="We strongly recommend setting up Seller Delivery.">
            <AppText variant="bodySmall">
              If AFOMA Shipping is unavailable for a buyer&apos;s address, Seller Delivery is the only way they can still
              order from you.
            </AppText>
            <Pressable accessibilityRole="button" onPress={() => setWizardVisible(true)}>
              <AppText variant="label" color="warningText" style={styles.link}>
                Set up Seller Delivery
              </AppText>
            </Pressable>
          </Notice>
        </View>
      ) : null}

      {scope === 'international' ? (
        <AppText variant="caption" color="textSecondary" style={styles.hint}>
          You can turn on both. Buyers then choose at checkout.
        </AppText>
      ) : null}

      {scope === 'domestic' ? (
        <SellerDeliverySheet
          visible={wizardVisible}
          currency={currency}
          profile={profile ?? null}
          initialOptions={region.seller_delivery_options}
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
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.xs,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginBottom: spacing.xs,
  },
  hint: {
    marginTop: spacing.sm,
    lineHeight: 18,
  },
  // Lines up under the method name (icon width + gap), clear of the row above.
  turnOff: {
    alignSelf: 'flex-start',
    marginLeft: TEXT_INDENT,
    marginBottom: spacing.sm,
    paddingVertical: spacing.xs,
  },
  turnOffLabel: {
    fontWeight: '600',
  },
  footerDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  warning: {
    marginTop: spacing.sm,
  },
  link: {
    marginTop: spacing.xs,
    textDecorationLine: 'underline',
  },
});
