import type { ListCardTone } from '../../../../components/list/ListCard';
import { formatLocalMoney } from '../../../../utils/currencyFormat';
import type { AdminProductCardAction } from '../../../admin/product-management/components/AdminProductCardActionsMenu';
import { formatCustomerName } from '../../../orders/utils/orderDisplay';
import type {
  SellerCommissionRecord,
  SellerEarningsCounts,
  SellerEarningsFilter,
} from '../types/sellerEarning';
import {
  formatSellerAffiliateShare,
  formatSellerEarning,
  formatSellerEarningOrderId,
  getSellerEarningLineItems,
} from './sellerEarningsDisplay';

/**
 * A seller's earnings list. Same filters and words as the website (lib/sellerEarnings.js); the server
 * makes the rows, one per order, and counts them (utils/sellerEarnings.js in the backend).
 */
const FILTERS: Array<{ value: SellerEarningsFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'inprocess', label: 'In Process' },
  { value: 'paid', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' },
];
const STATUS: Record<string, { label: string; tone: ListCardTone }> = {
  Pending: { label: 'Pending', tone: 'warning' },
  InProcess: { label: 'In Process', tone: 'neutral' },
  Paid: { label: 'Paid', tone: 'success' },
  Canceled: { label: 'Cancelled', tone: 'danger' },
};

export const earningFilters = (counts?: SellerEarningsCounts) =>
  FILTERS.map((filter) => ({ ...filter, count: counts?.[filter.value] }));

export const earningStatus = (record: SellerCommissionRecord) => STATUS[record.payoutStatus ?? ''] ?? STATUS.Pending;

export const earningType = (record: SellerCommissionRecord): 'Sale' | 'Reward' | 'Referral' =>
  record.rewardMilestone ? 'Reward' : record.seller ? 'Sale' : 'Referral';

/** The products, or what a reward is for. */
export const earningTitle = (record: SellerCommissionRecord): string =>
  (earningType(record) === 'Reward'
    ? record.rewardDescription || 'Seller reward'
    : getSellerEarningLineItems(record)
        .map((item) => item.productName)
        .join(', ')) || 'Deleted order';

export const earningPayout = (record: SellerCommissionRecord): string =>
  formatSellerEarning(record, earningType(record) === 'Referral' ? 'referral' : 'payout');

export const earningDate = (value?: string) =>
  value ? new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';

export const earningOrderNo = (record: SellerCommissionRecord): string =>
  record.orderId ? formatSellerEarningOrderId(record) : '';

/** "AM261224-0001 · Dec 3, 2026". */
export const earningSource = (record: SellerCommissionRecord): string =>
  [earningOrderNo(record), earningDate(record.createdAt)].filter(Boolean).join(' · ');

export const earningCustomer = (record: SellerCommissionRecord): string =>
  formatCustomerName(record.orderId?.userInfo) ?? '';

/** Money still to come, or why nothing is sent. */
export const earningNotes = (record: SellerCommissionRecord): string[] => {
  const left =
    record.leftAmountDisplay != null && record.displayCurrency
      ? formatLocalMoney(record.leftAmountDisplay, record.displayCurrency)
      : record.leftAmount
        ? formatLocalMoney(record.leftAmount, 'CAD')
        : '';
  return [left && `${left} still to come`, record.payAtVenue ? 'The customer paid you directly' : ''].filter(Boolean);
};

export const earningShare = (record: SellerCommissionRecord): string => {
  const share = formatSellerAffiliateShare(record);
  return share ? `Affiliate share: ${share}` : '';
};

/** Their own order, which they can open; a referral is an order of another shop. */
export const earningOwnOrderId = (record: SellerCommissionRecord): string | undefined =>
  earningType(record) === 'Sale' ? record.orderId?._id : undefined;

/** "preview" opens the order. */
export const earningActions = (record: SellerCommissionRecord): AdminProductCardAction[] => [
  { id: 'view', label: 'View Details' },
  ...(earningOwnOrderId(record) ? [{ id: 'preview' as const, label: 'View Order' }] : []),
];
