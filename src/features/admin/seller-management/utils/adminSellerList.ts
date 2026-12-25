import type { ListCardTone } from '../../../../components/list/ListCard';
import type {
  AdminSellerCounts,
  AdminSellerListFilter,
  AdminSellerListItem,
  AdminSellerShippingFilter,
} from '../types/adminSellerManagement';

/**
 * The admin's seller list. Same filters and words as the website (lib/adminSellers.js);
 * the server counts them (utils/adminSellerList.js in the backend).
 */
const FILTERS: Array<{ value: AdminSellerListFilter; label: string; alert?: boolean; need?: string }> = [
  { value: 'all', label: 'All' },
  { value: 'live', label: 'Shop On' },
  { value: 'waiting', label: 'To Approve', alert: true, need: 'to approve' },
  { value: 'changes', label: 'Not Approved' },
  { value: 'hidden', label: 'Shop Off' },
];

export const sellerFilters = (counts?: AdminSellerCounts) =>
  FILTERS.map((filter) => ({ ...filter, count: counts?.[filter.value] }));

export const isShopOn = (seller: AdminSellerListItem) => Number(seller.shop_status) === 1;

export function sellerStatus(seller: AdminSellerListItem): { label: string; tone: ListCardTone } {
  if (seller.status === 'Approved') {
    return isShopOn(seller) ? { label: 'Live', tone: 'success' } : { label: 'Shop Off', tone: 'neutral' };
  }
  return seller.status === 'Disapproved'
    ? { label: 'Not Approved', tone: 'danger' }
    : { label: 'To Approve', tone: 'warning' };
}

const ownerName = (seller: AdminSellerListItem) =>
  [seller.firstName?.trim(), seller.lastName?.trim()].filter(Boolean).join(' ');

/** The shop's name, or the owner's when the shop has none yet. */
export const shopName = (seller: AdminSellerListItem) =>
  seller.storeTitle?.trim() || ownerName(seller) || 'Unnamed seller';

/** Where the shop is. */
export const sellerPlace = (seller: AdminSellerListItem) =>
  [seller.state?.trim(), seller.country?.trim()].filter(Boolean).join(', ');

/** "18 listings, 15 in shop" */
export function listingsFact(seller: AdminSellerListItem): string {
  const { total = 0, live = 0 } = seller.listings ?? {};
  if (!total) return 'No listings yet';
  return `${total.toLocaleString('en-US')} listing${total === 1 ? '' : 's'}, ${live.toLocaleString('en-US')} in shop`;
}

/** Settings → Seller Shipping: who can ship. A seller needs a way to ship at home and one abroad. */
const SHIPPING_FILTERS: Array<{ value: AdminSellerShippingFilter; label: string; alert?: boolean; need?: string }> = [
  { value: 'all', label: 'All' },
  { value: 'shippingMissing', label: 'Not Ready', alert: true, need: 'not ready' },
  { value: 'shippingReady', label: 'Ready' },
];

export const shippingFilters = (counts?: AdminSellerCounts) =>
  SHIPPING_FILTERS.map((filter) => ({ ...filter, count: counts?.[filter.value] }));

/** What is missing, or null when the seller can ship. */
export function shippingProblem({ profileSetup }: AdminSellerListItem): { label: string; tone: ListCardTone } | null {
  const home = Boolean(profileSetup?.domesticShipping);
  const abroad = Boolean(profileSetup?.internationalShipping);
  if (home && abroad) return null;
  return {
    label: home ? 'No International Shipping' : abroad ? 'No Domestic Shipping' : 'Not Set Up',
    tone: 'warning',
  };
}
