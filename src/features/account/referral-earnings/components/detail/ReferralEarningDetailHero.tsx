import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ListStatus } from '../../../../../components/list/ListCard';
import { AppText } from '../../../../../components/ui/AppText';
import { colors, spacing } from '../../../../../design-system';
import { formatReferralEarningDate } from '../../../utils/referralEarningsDisplay';
import type { ReferralCommissionRecord } from '../../types/referralEarning';
import { affiliateEarningStatus } from '../../utils/referralEarningsList';
import { getReferralEarningLabel, getReferralEarningName } from '../../utils/referralEarningsListDisplay';

export interface ReferralEarningDetailHeroProps {
  record: ReferralCommissionRecord;
}

export function ReferralEarningDetailHero({ record }: ReferralEarningDetailHeroProps) {
  return (
    <View style={styles.hero}>
      <View style={styles.iconWrap}>
        <Ionicons name="people-outline" size={28} color={colors.textInverse} />
      </View>

      <View style={styles.copy}>
        <AppText variant="caption" color="textMuted" style={styles.orderLabel}>
          {getReferralEarningLabel(record)}
        </AppText>
        <AppText variant="h3" style={styles.customerName}>
          {getReferralEarningName(record)}
        </AppText>
        <AppText variant="bodySmall" color="textSecondary">
          {record.description ? 'A shop you brought' : 'Customer order'}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {formatReferralEarningDate(record)}
        </AppText>
        <ListStatus {...affiliateEarningStatus(record)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  copy: {
    flex: 1,
    gap: spacing.xs,
  },
  orderLabel: {
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  customerName: {
    color: colors.textPrimary,
  },
});
