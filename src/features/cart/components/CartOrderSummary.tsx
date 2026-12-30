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
  /** False for downloads and bookings: no shipping line. */
  ships?: boolean;
  /** Shown between the amounts and the total, e.g. the discount code. */
  beforeTotal?: ReactNode;
}

/** "NGN 1,763" as currency and figure: rows share a width, so both line up like table columns. */
function splitAmount(value: string): [string, string] | null {
  const parts = /^(-?)([A-Z]{3})\s+(.+)$/.exec(value);
  return parts ? [parts[2]!, `${parts[1]}${parts[3]}`] : null;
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
  const amount = typeof value === 'string' ? splitAmount(value) : null;
  const valueContent = amount ? (
    <View style={styles.amount} accessible accessibilityLabel={value as string}>
      {amount.map((part) => (
        <AppText key={part} variant={variant} style={[textStyle, styles.figures]}>
          {part}
        </AppText>
      ))}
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
        variant={emphasized ? 'h3' : 'body'}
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
  ships = true,
  beforeTotal,
}: CartOrderSummaryProps) {
  const subtotalLabel = typeof itemCount === 'number' ? `Items (${itemCount})` : 'Items';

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
      {ships ? <SummaryRow label="Shipping" value={pendingValue(shippingAmount)} /> : null}
      <SummaryRow
        label="Service charge"
        value={pendingValue(serviceChargeAmount)}
      />
      {beforeTotal}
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
  value: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  amount: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minWidth: 168,
  },
  figures: {
    fontVariant: ['tabular-nums'],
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
