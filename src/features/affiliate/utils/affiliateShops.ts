import { formatLocalMoney } from '../../../utils/currencyFormat';
import type { AffiliateShop } from '../api/affiliateApi';

/**
 * The shops an affiliate brought: words, filters and search. Same as the website (lib/affiliateShops.js).
 * The server sends all of them at once, the newest first.
 */
export type ShopFilter = '' | 'earned' | 'nothing';

/** earned is null when there was a fee but no exchange rate for it yet. */
const hasEarned = (shop: AffiliateShop) => shop.earned !== 0;

export const joinedText = (shop: AffiliateShop): string =>
  shop.joinedAt
    ? `Joined ${new Date(shop.joinedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}`
    : '';

/** What a shop earned them. */
export function earnedLine(shop: AffiliateShop, currency: string): { value: string; hint?: string } {
  if (!hasEarned(shop)) return { value: 'Nothing earned yet' };
  if (shop.earned == null) return { value: 'Earned', hint: 'amount not ready yet' };
  return { value: formatLocalMoney(shop.earned, currency), hint: 'earned' };
}

/** The shops whose name has these words. */
export function findShops(shops: AffiliateShop[], search = ''): AffiliateShop[] {
  const words = search.trim().toLowerCase().split(/\s+/);
  return shops.filter((shop) => words.every((word) => (shop.name || '').toLowerCase().includes(word)));
}

export const inShopFilter = (shops: AffiliateShop[], filter: ShopFilter): AffiliateShop[] =>
  filter ? shops.filter((shop) => hasEarned(shop) === (filter === 'earned')) : shops;

const FILTERS: Array<{ value: ShopFilter; label: string }> = [
  { value: '', label: 'All' },
  { value: 'earned', label: 'Earned' },
  { value: 'nothing', label: 'Nothing Yet' },
];

/** The filter's choices, each with how many it has. */
export const shopFilters = (shops: AffiliateShop[]) =>
  FILTERS.map((option) => ({ ...option, count: inShopFilter(shops, option.value).length }));

export const shopCount = (count: number): string => (count === 1 ? '1 seller' : `${count} sellers`);

/** For the dashboard: the five that earned them most, and whether each pays for a plan now. */
export const topShops = (shops: AffiliateShop[], currency: string) =>
  [...shops]
    .sort((a, b) => (b.earned ?? 0) - (a.earned ?? 0))
    .slice(0, 5)
    .map((shop) => ({
      key: shop._id,
      label: shop.name,
      detail: shop.paying == null ? joinedText(shop) : shop.paying ? 'Pays a subscription' : 'No paid subscription',
      value: shop.earned == null ? '–' : formatLocalMoney(shop.earned, currency),
      slug: shop.storeSlug,
    }));

const SOURCES: Record<string, string> = { link: 'Your link', coupon: 'Your coupons', shop: 'Shops you brought', referral: 'Referrals' };
export const sourceLabel = (key: string): string => SOURCES[key] ?? key;
