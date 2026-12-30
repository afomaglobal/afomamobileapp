import { StyleSheet, View } from 'react-native';

import { BottomSheet } from '../../../components/ui/BottomSheet';
import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import { OrderSuccessHeroArt } from './OrderSuccessHeroArt';

export interface OrderSuccessSheetProps {
  visible: boolean;
  onTrackOrder: () => void;
  onContinueShopping?: () => void;
  /**
   * Set for a guest checkout. Guests have no account, so the order screen (which needs sign-in)
   * isn't offered: the sheet points them to the confirmation and tracking emails instead.
   */
  guest?: { email?: string; orderNumber?: string };
}

export function OrderSuccessSheet({
  visible,
  onTrackOrder,
  onContinueShopping,
  guest,
}: OrderSuccessSheetProps) {
  const handleDismiss = onContinueShopping ?? onTrackOrder;
  const guestEmail = guest?.email?.trim();
  const guestOrderNumber = guest?.orderNumber?.trim();

  return (
    <BottomSheet
      visible={visible}
      onClose={handleDismiss}
      scrollable={false}
      chromeHeight={48}
      sheetStyle={styles.sheet}
      contentContainerStyle={styles.content}
    >
      <View style={styles.body}>
        <OrderSuccessHeroArt />

        <AppText variant="h2" style={styles.title}>
          Thank You!
        </AppText>

        <AppText variant="bodyMedium" style={styles.message}>
          For supporting a small business owner.
        </AppText>

        <AppText variant="body" color="textSecondary" style={styles.message}>
          Your order will be packed by the seller and should arrive within 3 to 4 business days.
        </AppText>

        {guest ? (
          <>
            {guestOrderNumber ? (
              <AppText variant="body" style={styles.message}>
                Order number: {guestOrderNumber}
              </AppText>
            ) : null}
            <AppText variant="body" color="textSecondary" style={styles.message}>
              {guestEmail
                ? `We've sent your order confirmation to ${guestEmail}. We'll email you tracking details as soon as your order ships.`
                : "We've emailed your order confirmation. We'll email you tracking details as soon as your order ships."}
            </AppText>
            <AppButton
              label="Continue Shopping"
              fullWidth
              size="lg"
              shape="pill"
              onPress={handleDismiss}
              style={styles.primaryAction}
            />
          </>
        ) : (
          <AppButton
            label="Order Tracking"
            fullWidth
            size="lg"
            shape="pill"
            onPress={onTrackOrder}
            style={styles.primaryAction}
          />
        )}

        {onContinueShopping && !guest ? (
          <AppButton
            label="Continue Shopping"
            variant="ghost"
            fullWidth
            onPress={onContinueShopping}
          />
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
  },
  body: {
    alignItems: 'center',
    gap: spacing.md,
    width: '100%',
  },
  title: {
    color: colors.textPrimary,
    fontWeight: '700',
    textAlign: 'center',
  },
  message: {
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: spacing.sm,
  },
  primaryAction: {
    marginTop: spacing.sm,
  },
});
