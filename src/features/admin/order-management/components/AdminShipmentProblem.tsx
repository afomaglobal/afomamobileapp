import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import { getErrorMessage } from '../../../../services/api/errors';
import { getAdminOrderById } from '../api/adminOrderManagementApi';
import { bookAdminOrderCourier } from '../api/adminOrderShippingApi';
import type { AdminOrderDetail } from '../types/adminOrderManagement';
import { shipmentProblemText, type UnbookedShipment } from '../utils/adminShipmentProblem';

interface AdminShipmentProblemProps {
  orderId: string;
  shipments?: UnbookedShipment[];
  onOrderUpdated: (order: AdminOrderDetail) => void;
}

/** Parcels of this paid order that have no courier, why, and a button to book again. */
export function AdminShipmentProblem({ orderId, shipments, onOrderUpdated }: AdminShipmentProblemProps) {
  const [bookingSellerId, setBookingSellerId] = useState<string | null>(null);

  if (!shipments?.length) {
    return null;
  }

  const book = async (shipment: UnbookedShipment) => {
    setBookingSellerId(shipment.sellerId);
    try {
      const { message } = await bookAdminOrderCourier(orderId, {
        sellerId: shipment.sellerId,
        checked: Boolean(shipment.maybeBooked),
      });
      Alert.alert('Shipment Created', message);
    } catch (error) {
      Alert.alert('Shipment Not Created', getErrorMessage(error, "We couldn't tell if it was booked. Check the order again."));
    }
    try {
      onOrderUpdated(await getAdminOrderById(orderId));
    } catch {
      // The order stays as shown; pull down to refresh it.
    } finally {
      setBookingSellerId(null);
    }
  };

  return (
    <>
      {shipments.map((shipment) => {
        const text = shipmentProblemText(shipment);
        return (
          <View key={shipment.sellerId} style={styles.notice} accessibilityRole="alert">
            <AppText variant="body" color="error" style={styles.title}>
              {text.title}
            </AppText>
            <AppText variant="bodySmall">{text.reason}</AppText>
            <AppText variant="bodySmall" color="textSecondary">
              {text.advice}
            </AppText>
            {shipments.length > 1 && shipment.seller ? (
              <AppText variant="bodySmall" color="textSecondary">
                Seller: {shipment.seller}
              </AppText>
            ) : null}
            <AppButton
              label="Create Shipment Again"
              fullWidth
              loading={bookingSellerId === shipment.sellerId}
              disabled={bookingSellerId !== null}
              style={styles.button}
              onPress={() =>
                Alert.alert('Create Shipment Again', text.confirm, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: text.confirmLabel, onPress: () => void book(shipment) },
                ])
              }
            />
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  notice: {
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.errorBorder,
    backgroundColor: colors.errorBg,
  },
  title: {
    fontWeight: '700',
  },
  button: {
    marginTop: spacing.sm,
  },
});
