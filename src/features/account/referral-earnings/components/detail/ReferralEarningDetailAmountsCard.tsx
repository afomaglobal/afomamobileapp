import { StyleSheet, View } from 'react-native';

import {
  AdminProductDetailCardShell,
  AdminProductDetailMetricRow,
} from '../../../../admin/product-management/components/detail/AdminProductDetailCardShell';
import { formatOrderDate } from '../../../../orders/utils/orderDisplay';
import {
  formatCommissionCustomerName,
  formatReferralAmount,
  formatReferralEarningDate,
} from '../../../utils/referralEarningsDisplay';
import type { ReferralCommissionRecord } from '../../types/referralEarning';
import { affiliateEarnedFrom, affiliateEarningItems, affiliateEarningStatus } from '../../utils/referralEarningsList';

export interface ReferralEarningDetailAmountsCardProps {
  record: ReferralCommissionRecord;
}

export function ReferralEarningDetailAmountsCard({ record }: ReferralEarningDetailAmountsCardProps) {
  const from = affiliateEarnedFrom(record);
  return (
    <AdminProductDetailCardShell title="Earning details" icon="cash-outline" iconVariant="solid">
      <View style={styles.rows}>
        <AdminProductDetailMetricRow label="You earn" value={formatReferralAmount(record)} />
        {from ? <AdminProductDetailMetricRow label="From" value={from} /> : null}
        {record.description ? null : (
          <AdminProductDetailMetricRow label="Customer" value={formatCommissionCustomerName(record)} />
        )}
        <AdminProductDetailMetricRow label="Payout status" value={affiliateEarningStatus(record).label} />
        <AdminProductDetailMetricRow label={record.description ? 'Date' : 'Order date'} value={formatReferralEarningDate(record)} />
        {record.payableFrom ? (
          <AdminProductDetailMetricRow label="Paid out from" value={formatOrderDate(record.payableFrom)} />
        ) : null}
        {record.payoutStatus === 'Paid' && record.payoutDate ? (
          <AdminProductDetailMetricRow label="Paid on" value={formatOrderDate(record.payoutDate)} />
        ) : null}
        {affiliateEarningItems(record).map((item, index) => (
          <AdminProductDetailMetricRow key={index} label={`${item.name} × ${item.quantity}`} value={item.total} />
        ))}
      </View>
    </AdminProductDetailCardShell>
  );
}

const styles = StyleSheet.create({
  rows: {
    gap: 4,
  },
});
