import type { AffiliateCommissionRecord } from '../../../services/types/commission';
import { formatLocalMoney } from '../../../utils/currencyFormat';
import { referralEarningCad } from '../referral-earnings/utils/referralEarningsSummary';
import { formatCustomerName, formatOrderDate, formatOrderDisplayId } from '../../orders/utils/orderDisplay';
import type { AppBadgeProps } from '../../../components/ui/AppBadge';

/** A summary total; '—' until it has loaded, so no other currency shows first. */
export function formatReferralSummaryAmount(amount: number | null | undefined, currency?: string): string {
  if (amount == null || !currency) {
    return '—';
  }
  return formatLocalMoney(amount, currency);
}

/** One earning, in the earner's own currency when the server converted it, else CAD. */
export function formatReferralAmount(record: AffiliateCommissionRecord): string {
  if (record.displayCurrency && record.earningAmountDisplay != null) {
    return formatLocalMoney(record.earningAmountDisplay, record.displayCurrency);
  }
  return formatLocalMoney(referralEarningCad(record), 'CAD');
}

export function formatCommissionOrderId(record: AffiliateCommissionRecord): string {
  return formatOrderDisplayId(record.orderId?._id);
}

export function formatReferralEarningDate(record: AffiliateCommissionRecord): string {
  return formatOrderDate(record.createdAt);
}

export function formatCommissionCustomerName(record: AffiliateCommissionRecord): string {
  return formatCustomerName(record.orderId?.userInfo) ?? '—';
}

export function formatPayoutStatus(status?: string): string {
  return status?.trim() || '—';
}

export function payoutStatusBadgeVariant(status?: string): AppBadgeProps['variant'] {
  const normalized = status?.trim().toLowerCase();

  if (normalized === 'paid') {
    return 'success';
  }

  if (normalized === 'pending' || normalized === 'inprocess' || normalized === 'in process') {
    return 'warning';
  }

  if (normalized === 'canceled' || normalized === 'cancelled') {
    return 'danger';
  }

  return 'neutral';
}
