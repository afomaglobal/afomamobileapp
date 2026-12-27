import type { ListCardTone } from '../../../components/list/ListCard';
import type { SellerOfferItem, SellerOfferSource } from './sellerOffersApi';

/** The seller's Offers list: words, filters and search. Same as the web (lib/sellerOffers.js there). */

export type OfferFilter = '' | 'waiting' | 'sent';
export type OfferPlace = '' | SellerOfferSource;

const day = (value?: string | null): string =>
  value ? new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '';

export const buyersLabel = (count: number): string => (count === 1 ? '1 buyer' : `${count} buyers`);

/** Is there a buyer who had no offer from this shop in the last week? */
export const canOffer = (item: SellerOfferItem): boolean => item.waiting > 0;

export const offerStatus = (item: SellerOfferItem): { label: string; tone: ListCardTone } =>
  canOffer(item) ? { label: 'Waiting', tone: 'warning' } : { label: 'Offer Sent', tone: 'success' };

export const offerPlace = (item: SellerOfferItem): string => (item.source === 'cart' ? 'Left in cart' : 'On wishlist');
export const offerDay = (item: SellerOfferItem): string => day(item.lastAt);

/** Under the number of buyers: some of them already have an offer, or when the last one was sent. */
export function offerHint(item: SellerOfferItem): string {
  if (canOffer(item)) {
    return item.waiting < item.buyers ? `${item.waiting} without an offer` : '';
  }
  return item.lastOfferAt ? `Sent ${day(item.lastOfferAt)}` : '';
}

export const OFFER_PLACES: { value: OfferPlace; label: string }[] = [
  { value: '', label: 'Everywhere' },
  { value: 'cart', label: 'Left in Cart' },
  { value: 'wishlist', label: 'On Wishlist' },
];

/** The products of one place ('' = everywhere) whose name has these words. */
export function findOffers(
  items: SellerOfferItem[],
  { place = '', search = '' }: { place?: OfferPlace; search?: string },
): SellerOfferItem[] {
  const words = search.trim().toLowerCase().split(/\s+/);
  return items.filter(
    ({ source, product }) =>
      (!place || source === place) && words.every((word) => (product.name || '').toLowerCase().includes(word)),
  );
}

export const inOfferFilter = (items: SellerOfferItem[], filter: OfferFilter): SellerOfferItem[] =>
  filter ? items.filter((item) => canOffer(item) === (filter === 'waiting')) : items;

const FILTERS: { value: OfferFilter; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'sent', label: 'Offer Sent' },
];

/** The filters, each with how many it has. */
export const offerFilters = (items: SellerOfferItem[]) =>
  FILTERS.map((option) => ({ ...option, count: inOfferFilter(items, option.value).length }));
