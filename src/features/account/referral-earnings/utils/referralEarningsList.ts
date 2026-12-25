import type { ListCardTone } from '../../../../components/list/ListCard';
import type { AffiliateEarningsCounts } from '../../../../services/types/commission';
import { formatLocalMoney } from '../../../../utils/currencyFormat';
import { formatOrderDate } from '../../../orders/utils/orderDisplay';
import { formatCommissionOrderId } from '../../utils/referralEarningsDisplay';
import type { ReferralCommissionRecord, ReferralEarningsPayoutStatusFilter } from '../types/referralEarning';

/**
 * An affiliate's earnings list. Same filters and words as the website (lib/affiliateEarnings.js); the server
 * makes the rows, one per order or subscription fee, and counts them (utils/earnerCommissions.js in the backend).
 */
const FILTERS: Array<{
  value: ReferralEarningsPayoutStatusFilter;
  count: keyof AffiliateEarningsCounts;
  label: string;
  tone: ListCardTone;
}> = [
  { value: '', count: 'all', label: 'All', tone: 'neutral' },
  { value: 'Pending', count: 'pending', label: 'Pending', tone: 'warning' },
  { value: 'InProcess', count: 'inprocess', label: 'In Process', tone: 'neutral' },
  { value: 'Paid', count: 'paid', label: 'Paid', tone: 'success' },
  { value: 'Canceled', count: 'cancelled', label: 'Cancelled', tone: 'danger' },
];
const FROM: Record<string, string> = { coupon: 'Coupon', link: 'Your link', shop: 'Shop you brought' };

export const affiliateFilters = (counts?: AffiliateEarningsCounts) =>
  FILTERS.map(({ value, label, count }) => ({ value, label, count: counts?.[count] }));

export function affiliateEarningStatus(record: ReferralCommissionRecord): { label: string; tone: ListCardTone } {
  const { label, tone } = FILTERS.find((f) => f.value && f.value === record.payoutStatus) ?? FILTERS[1];
  return { label, tone };
}

export const affiliateEarningItems = (record: ReferralCommissionRecord) =>
  (record.orderId?.cart ?? []).map((line) => ({
    name: line.productData?.productName || '—',
    quantity: Number(line.orderQuantiy) || 1,
    total:
      line.totalAmountDisplay != null && record.displayCurrency
        ? formatLocalMoney(line.totalAmountDisplay, record.displayCurrency)
        : formatLocalMoney(Number(line.totalAmount) || 0, 'CAD'),
  }));

/** The products, or the subscription of a shop they brought. */
export const affiliateEarningTitle = (record: ReferralCommissionRecord): string =>
  affiliateEarningItems(record)
    .map((item) => item.name)
    .join(', ') ||
  record.description ||
  'Deleted order';

/** "Your link, Coupon"; '' for referral pay from before. */
export const affiliateEarnedFrom = (record: ReferralCommissionRecord): string =>
  (record.earnedFrom ?? []).map((from) => FROM[from] ?? from).join(', ');

/** "AM261224-0001 · Dec 3, 2026" */
export const affiliateEarningSource = (record: ReferralCommissionRecord): string =>
  [record.orderId ? formatCommissionOrderId(record) : '', record.createdAt ? formatOrderDate(record.createdAt) : '']
    .filter(Boolean)
    .join(' · ');

/** "Paid out from Jan 22, 2027" while a share of a subscription fee waits; else ''. */
export const affiliateEarningHold = (record: ReferralCommissionRecord): string =>
  record.payableFrom ? `Paid out from ${formatOrderDate(record.payableFrom)}` : '';
