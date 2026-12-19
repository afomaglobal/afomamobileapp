import { StyleSheet, View } from 'react-native';

import {
  AdminProductDetailCardShell,
  AdminProductDetailMetricRow,
} from '../../../product-management/components/detail/AdminProductDetailCardShell';
import { formatCodeMoney } from '../../../../../utils/currencyFormat';
import type { AdminCommissionDisplayRow } from '../../types/adminCommission';
import { formatAdminCommissionAmount } from '../../utils/adminCommissionFormatters';
import { getAdminCommissionPrimaryPayoutAmount } from '../../utils/adminCommissionListDisplay';

export interface AdminCommissionDetailAmountsCardProps {
  row: AdminCommissionDisplayRow;
}

/** "NGN 31,500 (CAD 31.50)", or CAD only when there is no amount in the seller's currency. */
function bothAmounts(cad: number, local?: number | null, currency?: string): string {
  const inCad = formatAdminCommissionAmount(cad);
  return local != null ? `${formatCodeMoney(local, currency)} (${inCad})` : inCad;
}

export function AdminCommissionDetailAmountsCard({ row }: AdminCommissionDetailAmountsCardProps) {
  const primaryPayout = getAdminCommissionPrimaryPayoutAmount(row);

  return (
    <AdminProductDetailCardShell title="Amounts" icon="cash-outline" iconVariant="solid">
      <View style={styles.rows}>
        <AdminProductDetailMetricRow
          label="Commission amount"
          value={bothAmounts(row.commissionAmount, row.local?.commission, row.local?.currency)}
        />
        <AdminProductDetailMetricRow
          label={
            row.type === 'affiliate'
              ? 'Affiliate payout'
              : row.type === 'referral'
                ? 'Referral payout'
                : 'Seller payout'
          }
          value={bothAmounts(primaryPayout, row.local?.payout, row.local?.currency)}
        />
        {row.type === 'seller' && row.productNames !== '—' ? (
          <AdminProductDetailMetricRow label="Products" value={row.productNames} />
        ) : null}
      </View>
    </AdminProductDetailCardShell>
  );
}

const styles = StyleSheet.create({
  rows: {
    gap: 4,
  },
});
