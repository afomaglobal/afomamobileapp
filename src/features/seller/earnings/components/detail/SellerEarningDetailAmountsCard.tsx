import { StyleSheet, View } from 'react-native';

import { AppText } from '../../../../../components/ui/AppText';
import {
  AdminProductDetailCardShell,
  AdminProductDetailMetricRow,
} from '../../../../admin/product-management/components/detail/AdminProductDetailCardShell';
import type { SellerCommissionRecord } from '../../types/sellerEarning';
import { formatSellerAffiliateShare, getSellerEarningOrderValue } from '../../utils/sellerEarningsDisplay';
import { earningCustomer, earningDate, earningNotes, earningPayout, earningStatus } from '../../utils/sellerEarningsList';

export interface SellerEarningDetailAmountsCardProps {
  record: SellerCommissionRecord;
}

export function SellerEarningDetailAmountsCard({ record }: SellerEarningDetailAmountsCardProps) {
  const affiliateShare = formatSellerAffiliateShare(record);
  const orderValue = getSellerEarningOrderValue(record);
  const customer = earningCustomer(record);
  const paidOn = record.payoutStatus === 'Paid' ? earningDate(record.payoutDate) : '';

  return (
    <AdminProductDetailCardShell title="Amounts" icon="cash-outline" iconVariant="solid">
      <View style={styles.rows}>
        <AdminProductDetailMetricRow label="You get" value={earningPayout(record)} />
        {earningNotes(record).map((note) => (
          <AppText key={note} variant="caption" color="warningText">
            {note}
          </AppText>
        ))}
        {affiliateShare ? (
          <AdminProductDetailMetricRow label="Affiliate share (paid by you)" value={affiliateShare} />
        ) : null}
        {orderValue ? <AdminProductDetailMetricRow label="Order value" value={orderValue} /> : null}
        {customer ? <AdminProductDetailMetricRow label="Customer" value={customer} /> : null}
        <AdminProductDetailMetricRow label="Payout status" value={earningStatus(record).label} />
        {paidOn ? <AdminProductDetailMetricRow label="Paid on" value={paidOn} /> : null}
      </View>
    </AdminProductDetailCardShell>
  );
}

const styles = StyleSheet.create({
  rows: {
    gap: 4,
  },
});
