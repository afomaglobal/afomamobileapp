import { StyleSheet } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { spacing } from '../../../design-system';
import { CheckoutSurfaceCard } from '../../checkout/components/CheckoutSurfaceCard';
import { CartOrderSummary, type CartOrderSummaryProps } from './CartOrderSummary';
import { CartPromoCodeSection } from './CartPromoCodeSection';

export interface CartOrderSummaryCardProps extends CartOrderSummaryProps {
  onApplyPromo: (code: string) => Promise<void>;
  onRemovePromo?: () => void | Promise<void>;
  isApplyingCoupon?: boolean;
  appliedCode?: string;
  couponError?: string | null;
  couponMessage?: string | null;
}

export function CartOrderSummaryCard({
  onApplyPromo,
  onRemovePromo,
  isApplyingCoupon,
  appliedCode,
  couponError,
  couponMessage,
  currency = 'CAD',
  total = null,
  shippingPending = false,
  shippingCalculating = false,
  ...summaryProps
}: CartOrderSummaryCardProps) {
  return (
    <CheckoutSurfaceCard style={styles.card}>
      <AppText variant="h3">Order Summary</AppText>

      <CartOrderSummary
        currency={currency}
        total={total}
        shippingPending={shippingPending}
        shippingCalculating={shippingCalculating}
        {...summaryProps}
        beforeTotal={
          <CartPromoCodeSection
            onApply={onApplyPromo}
            onRemove={onRemovePromo}
            isApplying={isApplyingCoupon}
            appliedCode={appliedCode}
            error={couponError}
            message={couponMessage}
          />
        }
      />
    </CheckoutSurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
});
