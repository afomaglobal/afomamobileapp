import type { AffiliateCommissionRecord, AffiliateCommissionsResponse } from '../../../../services/types/commission';
import type { ReferralEarningsSummary } from '../types/referralEarning';

/** Earning in CAD (older servers send no earningAmount). */
export function referralEarningCad(record: AffiliateCommissionRecord): number {
  const value = Number(record.earningAmount ?? (record.affiliateAmount || record.referralAmount));
  return Number.isFinite(value) ? value : 0;
}

/** Currency every record can be shown in: the earner's own when the server converted all of them. */
export function referralSummaryCurrency(records: AffiliateCommissionRecord[]): string {
  const local = records.find((r) => r.displayCurrency)?.displayCurrency;
  if (local && records.every((r) => r.displayCurrency === local && r.earningAmountDisplay != null)) {
    return local;
  }
  return 'CAD';
}

export function sumReferralAmount(records: AffiliateCommissionRecord[], currency = 'CAD'): number {
  return records.reduce((total, record) => {
    const value = currency === 'CAD' ? referralEarningCad(record) : Number(record.earningAmountDisplay);
    return total + (Number.isFinite(value) ? value : 0);
  }, 0);
}

export function buildReferralEarningsSummary(
  pendingRecords: AffiliateCommissionRecord[],
  paidRecords: AffiliateCommissionRecord[],
  pendingCount: number,
  paidCount: number,
): ReferralEarningsSummary {
  const all = [...pendingRecords, ...paidRecords];
  const currency = all.length
    ? referralSummaryCurrency(all)
    : (pendingRecords[0]?.displayCurrency ?? 'CAD');
  return {
    pendingAmount: sumReferralAmount(pendingRecords, currency),
    paidAmount: sumReferralAmount(paidRecords, currency),
    pendingCount,
    paidCount,
    currency,
  };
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

export const EMPTY_REFERRAL_EARNINGS_SUMMARY: ReferralEarningsSummary = {
  pendingAmount: 0,
  paidAmount: 0,
  pendingCount: 0,
  paidCount: 0,
  currency: 'CAD',
};
