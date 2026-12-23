import type { Ionicons } from '@expo/vector-icons';

import { colors } from '../../../../design-system';
import type { AdminProductStatusChipTone } from '../../../admin/product-management/components/AdminProductStatusChip';
import { formatOrderDate } from '../../../orders/utils/orderDisplay';
import type { ReferralCommissionRecord } from '../types/referralEarning';
import {
  formatCommissionCustomerName,
  formatCommissionOrderId,
  formatPayoutStatus,
  formatReferralAmount,
  formatReferralEarningDate,
  payoutStatusBadgeVariant,
} from '../../utils/referralEarningsDisplay';

export function resolveReferralEarningAccentColor(record: ReferralCommissionRecord): string {
  const variant = payoutStatusBadgeVariant(record.payoutStatus);
  return variant === 'success' ? colors.textMuted : colors.primary;
}

export function resolveReferralEarningListIcon(): keyof typeof Ionicons.glyphMap {
  return 'people-outline';
}

export function resolveReferralEarningListStatusChips(record: ReferralCommissionRecord) {
  const status = formatPayoutStatus(record.payoutStatus);
  const variant = payoutStatusBadgeVariant(record.payoutStatus);

  return [
    {
      id: 'payout-status',
      label: status,
      icon: (variant === 'success' ? 'checkmark-circle-outline' : 'time-outline') as keyof typeof Ionicons.glyphMap,
      tone: (variant === 'success' ? 'success' : 'warning') as AdminProductStatusChipTone,
    },
  ];
}

export function getReferralEarningListSubtitle(record: ReferralCommissionRecord): string {
  return `Referral commission · ${formatReferralAmount(record)}`;
}

export function getReferralEarningPurchasedDate(record: ReferralCommissionRecord): string {
  return formatReferralEarningDate(record);
}

/** "ORDER #AM261223-0001", or "SUBSCRIPTION" for a fee paid by a shop they brought. */
export function getReferralEarningLabel(record: ReferralCommissionRecord): string {
  return record.description ? 'SUBSCRIPTION' : `ORDER #${formatCommissionOrderId(record)}`;
}

/** "Paid out from Jan 22, 2027" while a share of a subscription fee waits; else null. */
export function getReferralEarningHold(record: ReferralCommissionRecord): string | null {
  return record.payableFrom ? `Paid out from ${formatOrderDate(record.payableFrom)}` : null;
}

/** Who bought, or which shop paid its subscription. */
export function getReferralEarningName(record: ReferralCommissionRecord): string {
  return record.description?.replace(/^Subscription: /, '') ?? formatCommissionCustomerName(record);
}
