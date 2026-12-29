import { StyleSheet, View } from 'react-native';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppCard } from '../../../../components/ui/AppCard';
import { AppText } from '../../../../components/ui/AppText';
import { colors, spacing } from '../../../../design-system';
import type { SellerProfile } from '../../types/sellerProfile';
import { hasShopAddress } from '../utils/sellerDeliveryUtils';
import { PickupCityWarning } from './PickupCityWarning';

/**
 * The shop's one address, on the shipping page. It is the one in My Account; `onEdit` opens that form
 * (web: ShopAddressCard.jsx). `needed`: something was turned on without an address.
 */
export function ShopAddressCard({
  profile,
  needed,
  forAdmin = false,
  onEdit,
}: {
  profile: SellerProfile | null;
  needed: boolean;
  forAdmin?: boolean;
  onEdit: () => void;
}) {
  const added = hasShopAddress(profile);
  return (
    <AppCard variant="flat" style={[styles.card, needed && !added ? styles.missing : null]}>
      <View>
        <AppText variant="h3">Shop Address</AppText>
        <AppText variant="bodySmall" color="textSecondary">
          Couriers collect here, and delivery prices start here
        </AppText>
      </View>
      {added ? (
        <View>
          <AppText variant="bodyMedium" style={styles.bold}>
            {profile?.streetAddress}
          </AppText>
          <AppText variant="bodySmall">
            {[[profile?.city, profile?.state].filter(Boolean).join(', '), profile?.ZipCode].filter(Boolean).join(' ')}
          </AppText>
        </View>
      ) : (
        <AppText variant="bodySmall" color={needed ? 'error' : 'textPrimary'} accessibilityRole={needed ? 'alert' : undefined}>
          {forAdmin
            ? "Add the shop's address first. Shipping can't be turned on without it."
            : "Add your shop address first. You can't turn on shipping without it."}
        </AppText>
      )}
      {added && profile?.latitude == null ? (
        <AppText variant="bodySmall" color="textSecondary">
          The map doesn&apos;t know this exact street, so distances are measured from your city or area. Delivery prices can differ a little.
        </AppText>
      ) : null}
      {added ? <PickupCityWarning city={profile?.city ?? ''} countryCode={profile?.countryCode ?? ''} /> : null}
      <AppButton label={added ? 'Edit Address' : 'Add Shop Address'} variant={added ? 'outline' : 'primary'} onPress={onEdit} />
      <AppText variant="caption" color="textSecondary">
        {forAdmin
          ? "This is the address in the seller's account."
          : 'This is the address in My Account. Changing it in one place changes it in both.'}
      </AppText>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  missing: { borderColor: colors.error },
  bold: { fontWeight: '600' },
});
