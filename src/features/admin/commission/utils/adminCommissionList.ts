import type { ListCardTone } from '../../../../components/list/ListCard';
import { formatCodeMoney } from '../../../../utils/currencyFormat';
import type {
  AdminCommissionCounts,
  AdminCommissionDisplayRow,
  AdminCommissionFilter,
  AdminCommissionPayeeFilter,
} from '../types/adminCommission';

/**
 * The commission list. Same filters and words as the website (lib/commissionList.js);
 * the server counts them (utils/commissionList.js in the backend).
 */
const FILTERS: Array<{ value: AdminCommissionFilter; label: string; need?: string }> = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending', need: 'pending' },
  { value: 'inprocess', label: 'In Process' },
  { value: 'paid', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' },
];
export const COMMISSION_PAYEES: Array<{ value: AdminCommissionPayeeFilter; label: string }> = [
  { value: 'all', label: 'Everyone' },
  { value: 'seller', label: 'Sellers' },
  { value: 'affiliate', label: 'Affiliates' },
  { value: 'referral', label: 'Referrals' },
];
const STATUS: Record<string, { label: string; tone: ListCardTone }> = {
  Pending: { label: 'Pending', tone: 'warning' },
  InProcess: { label: 'In Process', tone: 'neutral' },
  Paid: { label: 'Paid', tone: 'success' },
  Canceled: { label: 'Cancelled', tone: 'danger' },
};
const TYPE_LABEL = { seller: 'Seller', affiliate: 'Affiliate', referral: 'Referral' };

export const commissionFilters = (counts?: AdminCommissionCounts) =>
  FILTERS.map((filter) => ({ ...filter, count: counts?.[filter.value] }));

export const commissionStatus = (row: AdminCommissionDisplayRow) => STATUS[row.payoutStatus] ?? STATUS.Pending;
export const commissionPayee = (row: AdminCommissionDisplayRow) => TYPE_LABEL[row.type];

export const commissionInitials = (row: AdminCommissionDisplayRow) =>
  row.recipientName
    .split(' ')
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

/** The payee's currency when it is known, else CAD: "NGN 31,500". */
const oneAmount = (cad = 0, local?: number | null, currency?: string) =>
  !cad ? '—' : local != null ? formatCodeMoney(local, currency) : formatCodeMoney(cad, 'CAD');

export const commissionPayout = (row: AdminCommissionDisplayRow) =>
  oneAmount(row.payoutAmount ?? row.affiliateAmount ?? row.referralAmount, row.local?.payout, row.local?.currency);

/** "AFOMA earns NGN 3,500"; "" when there is nothing. */
export const commissionEarned = (row: AdminCommissionDisplayRow) =>
  row.commissionAmount
    ? `AFOMA earns ${oneAmount(row.commissionAmount, row.local?.commission, row.local?.currency)}`
    : '';

export const commissionDate = (value?: string) =>
  value ? new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';

/** "AM261224-0001 · Dec 3, 2026", or what a payout without an order is for. */
export const commissionSource = (row: AdminCommissionDisplayRow) =>
  [row.source, commissionDate(row.purchasedAt)].filter(Boolean).join(' · ');

/** What an admin should know before paying: money left, not payable yet, and the warnings. */
export const commissionNotes = (row: AdminCommissionDisplayRow): string[] =>
  [
    row.partPaid && row.left ? `${oneAmount(row.left.cad, row.left.local, row.local?.currency)} left to pay` : '',
    row.heldUntil ? `Can be paid from ${commissionDate(row.heldUntil)}` : '',
    ...(row.warnings ?? []),
  ].filter(Boolean);
