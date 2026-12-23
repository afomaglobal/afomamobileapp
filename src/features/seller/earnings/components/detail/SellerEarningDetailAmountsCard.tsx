import { StyleSheet, View } from 'react-native';

import {
  AdminProductDetailCardShell,
  AdminProductDetailMetricRow,
} from '../../../../admin/product-management/components/detail/AdminProductDetailCardShell';
import type { SellerCommissionRecord } from '../../types/sellerEarning';
import {
  formatPayoutStatus,
  formatSellerAffiliateShare,
  formatSellerEarning,
  formatSellerEarningCustomerName,
} from '../../utils/sellerEarningsDisplay';

export interface SellerEarningDetailAmountsCardProps {
  record: SellerCommissionRecord;
}

export function SellerEarningDetailAmountsCard({ record }: SellerEarningDetailAmountsCardProps) {
  const affiliateShare = formatSellerAffiliateShare(record);

  return (
    <AdminProductDetailCardShell title="Amounts" icon="cash-outline" iconVariant="solid">
      <View style={styles.rows}>
        <AdminProductDetailMetricRow
          label="Seller payout"
          value={formatSellerEarning(record, 'payout')}
        />
        <AdminProductDetailMetricRow
          label="Referral amount"
          value={formatSellerEarning(record, 'referral')}
        />
        {affiliateShare ? (
          <AdminProductDetailMetricRow label="Affiliate share (paid by you)" value={affiliateShare} />
        ) : null}
        <AdminProductDetailMetricRow label="Customer" value={formatSellerEarningCustomerName(record)} />
        <AdminProductDetailMetricRow label="Payout status" value={formatPayoutStatus(record.payoutStatus)} />
      </View>
    </AdminProductDetailCardShell>
  );
}

const styles = StyleSheet.create({
  rows: {
    gap: 4,
  },
});
