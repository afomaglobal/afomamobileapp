import type {
  AdminCommissionCartItem,
  AdminCommissionDisplayRow,
  AdminCommissionPartyRef,
  AdminCommissionRecord,
} from '../types/adminCommission';
import { payoutState, sumCommissionLocal, sumPartnerLocal } from '../../utils/adminMoney';
import { formatOrderDisplayId } from '../../../orders/utils/orderNumber';
import { getRawOrderId } from './adminCommissionRecordMerge';

function getCartItems(cart: unknown): AdminCommissionCartItem[] {
  if (Array.isArray(cart)) {
    return cart.filter(Boolean) as AdminCommissionCartItem[];
  }

  if (cart && typeof cart === 'object') {
    return Object.values(cart as Record<string, AdminCommissionCartItem>).filter(Boolean);
  }

  return [];
}

const formatPartyName = (party?: AdminCommissionPartyRef | null): string =>
  `${party?.firstName?.trim() ?? ''} ${party?.lastName?.trim() ?? ''}`.trim() || 'Deleted account';

const add = (records: AdminCommissionRecord[], key: 'commissionAmount' | 'payoutAmount' | 'affiliateAmount' | 'referralAmount') =>
  records.reduce((sum, record) => sum + (Number(record[key]) || 0), 0);

function payeeType(record: AdminCommissionRecord): AdminCommissionDisplayRow['type'] {
  if (record.seller) return 'seller';
  if (Number(record.affiliateAmount) > 0) return 'affiliate';
  return Number(record.referralAmount) > 0 ? 'referral' : 'seller';
}

const isCancelled = (record: AdminCommissionRecord) =>
  record.payoutStatus === 'Canceled' || record.payoutStatus === 'Cancelled';

/**
 * One row per payout, as on the website: a payee's records on one order, which are paid together.
 * Records without an order (a subscription share, a seller reward) stand alone.
 */
export function mapAdminCommissionRecordsToDisplayRows(records: AdminCommissionRecord[]): AdminCommissionDisplayRow[] {
  const groups = new Map<string, AdminCommissionRecord[]>();
  records.forEach((record) => {
    const orderId = getRawOrderId(record);
    const payee = record.seller?._id ?? record.userId?._id ?? '';
    const key = orderId ? [orderId, payeeType(record), payee].join(':') : record._id;
    groups.set(key, [...(groups.get(key) ?? []), record]);
  });
  return [...groups.values()].map(toDisplayRow);
}

function toDisplayRow(own: AdminCommissionRecord[]): AdminCommissionDisplayRow {
  const [first] = own;
  const type = payeeType(first);
  const orderId = getRawOrderId(first) ?? '';
  const order = typeof first.orderId === 'object' && first.orderId ? first.orderId : undefined;
  const sellerId = first.seller?._id;
  const names =
    type === 'seller'
      ? getCartItems(order?.cart)
          .filter((item) => item.productData?.seller?._id === sellerId)
          .map((item) => item.productData?.productName?.trim())
          .filter(Boolean)
      : [];

  // A cancelled item isn't paid: the rest of the order still counts.
  const live = own.filter((record) => !isCancelled(record));
  const kept = live.length ? live : own;
  const open = own.filter((record) => (record.payoutStatus || 'Pending') === 'Pending' && !record.isPayout);
  const state = payoutState(own);
  const amountKey = type === 'seller' ? 'payoutAmount' : type === 'affiliate' ? 'affiliateAmount' : 'referralAmount';
  const inTheirs = (records: AdminCommissionRecord[]) =>
    (type === 'seller' ? sumCommissionLocal(records) : sumPartnerLocal(records)) || undefined;
  const orderDisplayId = orderId ? formatOrderDisplayId(order ?? { _id: orderId }) : '—';
  const waits = state.status === 'Pending' && first.payableFrom && new Date(first.payableFrom) > new Date();

  return {
    commissionId: first._id,
    orderId,
    orderDisplayId,
    source: orderId ? orderDisplayId : first.rewardDescription || 'Seller reward',
    type,
    payoutStatus: state.status,
    isPayout: state.isPayout,
    commissionAmount: add(kept, 'commissionAmount'),
    [amountKey]: add(kept, amountKey),
    local: inTheirs(kept),
    partPaid: open.length > 0 && own.some((record) => !open.includes(record) && !isCancelled(record)),
    left: { cad: add(open, amountKey), local: inTheirs(open)?.payout },
    heldUntil: waits ? first.payableFrom : undefined,
    warnings: [...new Set(own.flatMap((record) => record.warnings ?? []))],
    recipientName: formatPartyName(type === 'seller' ? first.seller : first.userId),
    productNames: names.join(', ') || '—',
    purchasedAt: first.createdAt,
    rowKey: `${first._id}:${type}`,
  };
}
