import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppDivider } from '../../../../components/ui/AppDivider';
import { AppText } from '../../../../components/ui/AppText';
import { colors, spacing } from '../../../../design-system';
import { OrderDetailCollapsibleSection } from '../../../orders/components/OrderDetailCollapsibleSection';
import { formatCodeMoney } from '../../../../utils/currencyFormat';
import {
  calculateOrderGrandTotal,
  calculateOrderItemsSubTotal,
  calculateOrderServiceFees,
  calculateOrderShippingTotal,
  calculateOrderTotalCad,
  formatOrderMoney,
  getOrderCurrency,
} from '../../../orders/utils/orderPricing';
import { adminOrderSellerItemsText } from '../../utils/adminMoney';
import type { AdminOrderDetail } from '../types/adminOrderManagement';
import { formatAdminPaymentStatus } from '../utils/adminOrderDetailDisplay';

interface AdminOrderPaymentSummaryCardProps {
  order: AdminOrderDetail;
  itemCount: number;
  subtotal: number;
  shipping: number;
  serviceFees: number;
  total: number;
  /** Admin screens: amounts are in CAD; each row also shows what the buyer paid in their currency. */
  adminView?: boolean;
  footer?: ReactNode;
}

function SummaryRow({
  label,
  value,
  subValue,
  emphasized = false,
}: {
  label: string;
  value: string;
  /** Same amount in CAD, in a second column. */
  subValue?: string;
  emphasized?: boolean;
}) {
  return (
    <View style={styles.row}>
      <AppText variant={emphasized ? 'bodyMedium' : 'bodySmall'} style={styles.rowLabel}>
        {label}
      </AppText>
      <AppText
        variant={emphasized ? 'bodyMedium' : 'bodySmall'}
        style={[emphasized ? styles.totalValue : styles.rowValue, subValue ? styles.column : null]}
      >
        {value}
      </AppText>
      {subValue ? (
        <AppText
          variant={emphasized ? 'bodyMedium' : 'bodySmall'}
          style={[emphasized ? styles.totalValue : styles.rowValue, styles.column]}
        >
          {subValue}
        </AppText>
      ) : null}
    </View>
  );
}

export function AdminOrderPaymentSummaryCard({
  order,
  itemCount,
  subtotal,
  shipping,
  serviceFees,
  total,
  adminView = false,
  footer,
}: AdminOrderPaymentSummaryCardProps) {
  const paymentStatus = formatAdminPaymentStatus(order.paymentStatus);
  const currency = getOrderCurrency(order).toUpperCase();
  const bothCurrencies = adminView && currency !== 'CAD';
  const paid = (amount: number) => formatCodeMoney(amount, currency);
  const money = (amount: number) =>
    adminView ? formatCodeMoney(amount) : formatOrderMoney(order, amount);
  /** Admin: the buyer's currency and CAD, in two columns. */
  const amounts = (paidAmount: number, amount: number) =>
    bothCurrencies
      ? { value: paid(paidAmount), subValue: formatCodeMoney(amount) }
      : { value: money(amount) };
  const itemsPaid = paid(calculateOrderItemsSubTotal(order));
  const sellerItems = adminView ? adminOrderSellerItemsText(order) : '';
  const otherTotal =
    !adminView && currency !== 'CAD' && calculateOrderTotalCad(order) > 0
      ? `CAD ${calculateOrderTotalCad(order).toFixed(2)}`
      : '';

  return (
    <OrderDetailCollapsibleSection
      title="Payment Summary"
      icon="cash-outline"
      variant="primary"
      initiallyExpanded
      collapsedPreview={
        <AppText variant="caption" style={styles.collapsedTotal} numberOfLines={1}>
          {money(total)}
        </AppText>
      }
    >
      {sellerItems && sellerItems !== itemsPaid ? (
        <SummaryRow label="Seller's price" value={sellerItems} />
      ) : null}
      {bothCurrencies ? <SummaryRow label="" value="Buyer paid" subValue="In CAD" /> : null}
      <SummaryRow
        label={`Subtotal (${itemCount} item${itemCount === 1 ? '' : 's'})`}
        {...amounts(calculateOrderItemsSubTotal(order), subtotal)}
      />
      <SummaryRow
        label="Shipping"
        {...amounts(calculateOrderShippingTotal(order), shipping)}
      />
      <SummaryRow
        label="Service fees"
        {...(serviceFees > 0
          ? amounts(calculateOrderServiceFees(order), serviceFees)
          : { value: '—' })}
      />
      {bothCurrencies ? null : <SummaryRow label="Payment status" value={paymentStatus} />}

      <AppDivider style={styles.divider} />

      {bothCurrencies ? (
        <>
          <SummaryRow
            emphasized
            label="Total"
            value={paid(calculateOrderGrandTotal(order))}
            subValue={formatCodeMoney(total)}
          />
          <SummaryRow label="Payment status" value={paymentStatus} />
        </>
      ) : (
        <View style={styles.totalRow}>
          <AppText variant="caption" style={styles.totalLabel}>
            TOTAL
          </AppText>
          <AppText variant="h2" style={styles.totalValue}>
            {money(total)}
          </AppText>
        </View>
      )}
      {otherTotal ? (
        <AppText variant="caption" style={styles.cadTotal}>
          {otherTotal}
        </AppText>
      ) : null}

      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </OrderDetailCollapsibleSection>
  );
}

const styles = StyleSheet.create({
  cadTotal: {
    textAlign: 'right',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  rowLabel: {
    color: 'rgba(255,255,255,0.82)',
    flex: 1,
  },
  rowValue: {
    color: colors.textInverse,
    fontWeight: '600',
    textAlign: 'right',
  },
  /** Wide enough for "NGN 1,250,000"; fixed, so both currencies line up in every row. */
  column: {
    width: 104,
    textAlign: 'right',
  },
  divider: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    marginVertical: spacing.sm,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  totalLabel: {
    color: 'rgba(255,255,255,0.78)',
    letterSpacing: 0.8,
    fontWeight: '700',
    paddingBottom: 4,
  },
  totalValue: {
    color: colors.textInverse,
    fontWeight: '800',
  },
  collapsedTotal: {
    color: colors.textInverse,
    fontWeight: '700',
  },
  footer: {
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.22)',
  },
});
