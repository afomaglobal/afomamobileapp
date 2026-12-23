import type { AppBadgeProps } from '../../../../components/ui/AppBadge';
import type { CartLineItem } from '../../../../services/types/cart';
import { formatCadAmount, formatLocalMoney } from '../../../../utils/currencyFormat';
import type { SellerDashboardPayoutSummary } from '../../dashboard/types';
import {
  calculateSellerOrderLineTotal,
  formatSellerOrderMoney,
} from '../../orders/utils/sellerOrderPricing';
import { formatCustomerName, formatOrderDate, formatOrderDisplayId } from '../../../orders/utils/orderDisplay';
import type { SellerCommissionRecord, SellerEarningLineItem } from '../types/sellerEarning';

export function formatSellerEarningAmount(amount?: number | string | null): string {
  return formatCadAmount(amount);
}

export function formatSellerEarningSummaryAmount(amount?: number | string | null): string {
  return formatCadAmount(amount, 'CAD 0.00');
}

/**
 * A payout or referral amount in the seller's own currency (sent by the server), else in CAD.
 * Payouts keep the exact amount fixed at the sale; older ones use today's rate.
 */
export function formatSellerEarning(
  record: SellerCommissionRecord,
  field: 'payout' | 'referral',
): string {
  const local = field === 'payout' ? record.payoutAmountDisplay : record.referralAmountDisplay;
  if (local != null && record.displayCurrency) {
    return local ? formatLocalMoney(local, record.displayCurrency) : '—';
  }
  if (field === 'payout' && record.payoutAmountLocal != null && record.payoutCurrency) {
    return formatLocalMoney(record.payoutAmountLocal, record.payoutCurrency);
  }
  return formatSellerEarningAmount(field === 'payout' ? record.payoutAmount : record.referralAmount);
}

/** The affiliate's share of this sale, already taken off the payout; null when there was none. */
export function formatSellerAffiliateShare(record: SellerCommissionRecord): string | null {
  if (!(Number(record.affiliateFee) > 0)) {
    return null;
  }
  return record.affiliateFeeDisplay != null && record.displayCurrency
    ? formatLocalMoney(record.affiliateFeeDisplay, record.displayCurrency)
    : formatSellerEarningAmount(record.affiliateFee);
}

/** Pending or paid payout total, in the seller's own currency when the server sends it. */
export function formatSellerPayoutTotal(
  summary: SellerDashboardPayoutSummary | null | undefined,
  kind: 'pending' | 'paid',
): string {
  // Not loaded yet: show a dash, not CAD 0.00 that then changes to the seller's currency.
  if (!summary) {
    return '—';
  }
  const local =
    kind === 'pending' ? summary?.totalPendingPayoutAmountLocal : summary?.totalPaidPayoutAmountLocal;
  if (local != null && summary?.currency) {
    return formatLocalMoney(local, summary.currency);
  }
  const cad = kind === 'pending' ? summary?.totalPendingPayoutAmount : summary?.totalPaidPayoutAmount;
  return formatLocalMoney(cad ?? 0, 'CAD');
}

export function formatSellerEarningOrderId(record: SellerCommissionRecord): string {
  return formatOrderDisplayId(record.orderId);
}

export function formatSellerEarningCustomerName(record: SellerCommissionRecord): string {
  return formatCustomerName(record.orderId?.userInfo) ?? '—';
}

export function formatSellerEarningDate(record: SellerCommissionRecord): string {
  return formatOrderDate(record.createdAt);
}

export function formatPayoutStatus(status?: string): string {
  const name = status?.trim();
  return name === 'InProcess' ? 'In Progress' : name || '—';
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

function getCartItems(cart: unknown): CartLineItem[] {
  if (Array.isArray(cart)) {
    return cart.filter(Boolean) as CartLineItem[];
  }

  if (cart && typeof cart === 'object') {
    return Object.values(cart as Record<string, CartLineItem>).filter(Boolean);
  }

  return [];
}

function formatQuantity(quantity?: number | string): string {
  if (quantity == null || quantity === '') {
    return '—';
  }

  return String(quantity);
}

/** Web parity: only cart lines belonging to this commission's seller. */
export function getSellerEarningLineItems(record: SellerCommissionRecord): SellerEarningLineItem[] {
  const sellerId = record.seller?._id;
  const items = getCartItems(record.orderId?.cart);

  const sellerItems = items.filter((item) => {
    if (!sellerId) {
      return true;
    }

    return item.productData?.seller?._id === sellerId;
  });

  if (sellerItems.length === 0) {
    return [];
  }

  // Only this seller's lines, so their currency decides how amounts are shown.
  const order = record.orderId ? { ...record.orderId, cart: sellerItems } : undefined;

  return sellerItems.map((item) => ({
    productName: item.productData?.productName?.trim() || '—',
    sku: item.productData?.sku?.trim() || '—',
    quantity: formatQuantity(item.orderQuantiy),
    lineTotal: order
      ? formatSellerOrderMoney(order, calculateSellerOrderLineTotal(item, order))
      : '—',
  }));
}

export function commissionMatchesProductSearch(
  record: SellerCommissionRecord,
  searchTerm: string,
): boolean {
  const normalized = searchTerm.trim().toLowerCase();
  if (!normalized) {
    return true;
  }

  const lineItems = getSellerEarningLineItems(record);
  return lineItems.some((item) => item.productName.toLowerCase().includes(normalized));
}
