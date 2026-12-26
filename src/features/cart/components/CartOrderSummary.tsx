import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import { formatProductPrice } from '../../products/utils/productDisplay';

export interface CartOrderSummaryProps {
  currency?: string;
  itemCount?: number;
  subTotal: number;
  discountAmount?: number;
  /** From couponDiscountLabel. */
  discountLabel?: string;
  shippingAmount?: number | null;
  serviceChargeAmount?: number | null;
  total?: number | null;
  shippingPending?: boolean;
  /** Carrier rates are being fetched for the current cart. */
  shippingCalculating?: boolean;
}

function SummaryRow({
  label,
  value,
  valueColor,
  emphasized = false,
}: {
  label: string;
  value: ReactNode;
  valueColor?: string;
  emphasized?: boolean;
}) {
  const variant = emphasized ? 'h3' : 'bodyMedium';
  const textStyle = valueColor ? { color: valueColor } : emphasized ? styles.totalValue : styles.value;
  // "NGN 5,000.00" or "-NGN 500.00": code on the left, figure on the right, in line down the rows.
  const money = typeof value === 'string' ? /^(-?)([A-Z]{3}) (.+)$/.exec(value) : null;
  const valueContent = money ? (
    <View style={styles.money}>
      <AppText variant={variant} style={textStyle}>
        {money[2]}
      </AppText>
      <AppText variant={variant} style={textStyle}>
        {`${money[1]}${money[3]}`}
      </AppText>
    </View>
  ) : typeof value === 'string' ? (
    <AppText variant={variant} style={textStyle}>
      {value}
    </AppText>
  ) : (
    value
  );

  return (
    <View style={styles.row}>
      <AppText
        variant={emphasized ? 'bodyMedium' : 'body'}
        color={emphasized ? 'textPrimary' : 'textSecondary'}
        style={styles.label}
      >
        {label}
      </AppText>
      {valueContent}
    </View>
  );
}

function formatSummaryAmount(amount: number | null | undefined, currency: string): string {
  if (amount == null) {
    return '—';
  }

  if (amount <= 0) {
    return formatProductPrice(0, currency);
  }

  return formatProductPrice(amount, currency);
}

export function CartOrderSummary({
  currency = 'CAD',
  itemCount,
  subTotal,
  discountAmount = 0,
  discountLabel = 'Discount',
  shippingAmount = null,
  serviceChargeAmount = null,
  total = null,
  shippingPending = false,
  shippingCalculating = false,
}: CartOrderSummaryProps) {
  const subtotalLabel =
    typeof itemCount === 'number'
      ? `Subtotal (${itemCount} ${itemCount === 1 ? 'item' : 'items'})`
      : 'Subtotal';

  const calculatingValue = (
    <AppText variant="bodyMedium" color="textMuted" style={styles.calculating}>
      Calculating…
    </AppText>
  );
  const pendingValue = (amount: number | null | undefined) =>
    shippingCalculating ? calculatingValue : formatSummaryAmount(shippingPending ? null : amount, currency);

  return (
    <View style={styles.section}>
      <SummaryRow label={subtotalLabel} value={formatProductPrice(subTotal, currency)} />
      {discountAmount > 0 ? (
        <SummaryRow
          label={discountLabel}
          value={`-${formatProductPrice(discountAmount, currency)}`}
          valueColor={colors.success}
        />
      ) : null}
      <SummaryRow
        label="Shipping"
        value={pendingValue(shippingAmount)}
      />
      <SummaryRow
        label="Estimated tax & fees"
        value={pendingValue(serviceChargeAmount)}
      />
      <View style={styles.divider} />
      <SummaryRow
        label="Total"
        value={pendingValue(total)}
        emphasized
        valueColor={colors.textPrimary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  label: {
    flexShrink: 1,
  },
  money: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minWidth: 140,
  },
  value: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  totalValue: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  calculating: {
    fontStyle: 'italic',
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderStrong,
    marginVertical: spacing.xs,
  },
});
