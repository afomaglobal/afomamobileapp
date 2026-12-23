import { StyleSheet, View } from 'react-native';

import {
  AdminProductDetailCardShell,
  AdminProductDetailMetricRow,
} from '../../../../admin/product-management/components/detail/AdminProductDetailCardShell';
import {
  formatCommissionCustomerName,
  formatPayoutStatus,
  formatReferralAmount,
  formatReferralEarningDate,
} from '../../../utils/referralEarningsDisplay';
import { formatOrderDate } from '../../../../orders/utils/orderDisplay';
import type { ReferralCommissionRecord } from '../../types/referralEarning';

export interface ReferralEarningDetailAmountsCardProps {
  record: ReferralCommissionRecord;
}

export function ReferralEarningDetailAmountsCard({ record }: ReferralEarningDetailAmountsCardProps) {
  return (
    <AdminProductDetailCardShell title="Commission details" icon="cash-outline" iconVariant="solid">
      <View style={styles.rows}>
        <AdminProductDetailMetricRow
          label="Referral amount"
          value={formatReferralAmount(record)}
        />
        {record.description ? null : (
          <AdminProductDetailMetricRow label="Customer" value={formatCommissionCustomerName(record)} />
        )}
        <AdminProductDetailMetricRow label="Payout status" value={formatPayoutStatus(record.payoutStatus)} />
        <AdminProductDetailMetricRow label={record.description ? 'Date' : 'Order date'} value={formatReferralEarningDate(record)} />
        {record.payableFrom ? (
          <AdminProductDetailMetricRow label="Paid out from" value={formatOrderDate(record.payableFrom)} />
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
