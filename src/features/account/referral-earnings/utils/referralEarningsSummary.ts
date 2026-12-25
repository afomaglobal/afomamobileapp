import type { AffiliateCommissionRecord, AffiliateCommissionsResponse } from '../../../../services/types/commission';
import type { ReferralEarningsSummary } from '../types/referralEarning';

/** Earning in CAD (older servers send no earningAmount). */
export function referralEarningCad(record: AffiliateCommissionRecord): number {
  const value = Number(record.earningAmount ?? (record.affiliateAmount || record.referralAmount));
  return Number.isFinite(value) ? value : 0;
}

/** The server's own totals; null from older servers, which send none. */
export function referralSummaryFromTotals({
  totals,
  currency,
}: AffiliateCommissionsResponse): ReferralEarningsSummary | null {
  if (!totals) return null;
  const { pending, paid } = totals;
  const local = currency && pending.amountDisplay != null && paid.amountDisplay != null;
  return {
    pendingAmount: local ? Number(pending.amountDisplay) : pending.amount,
    paidAmount: local ? Number(paid.amountDisplay) : paid.amount,
    pendingCount: pending.orders,
    paidCount: paid.orders,
    currency: local ? currency : 'CAD',
  };
}
