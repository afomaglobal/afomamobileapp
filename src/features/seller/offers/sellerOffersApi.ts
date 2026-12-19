import { apiGet, apiPost } from '../../../services/api/request';

export type SellerOfferSource = 'wishlist' | 'cart';

/** A product buyers saved, or left in their cart for a day. Buyers are never named. */
export interface SellerOfferItem {
  source: SellerOfferSource;
  product: { _id: string; name: string; image?: string | null };
  buyers: number;
  /** Buyers who had no offer from this shop in the last week. */
  waiting: number;
  lastAt: string;
  lastOfferAt?: string | null;
}

/** GET /seller-offers/:sellerId */
export async function getSellerOffers(sellerId: string): Promise<SellerOfferItem[]> {
  const { items } = await apiGet<{ items?: SellerOfferItem[] }>(
    `/seller-offers/${encodeURIComponent(sellerId)}`,
    undefined,
    'Failed to load offers',
  );
  return items ?? [];
}

/** POST /seller-offers/:sellerId — returns how many buyers got the coupon. */
export async function sendSellerOffer(
  sellerId: string,
  body: { couponId: string; productId: string; source: SellerOfferSource },
): Promise<number> {
  const { sent } = await apiPost<{ sent: number }>(
    `/seller-offers/${encodeURIComponent(sellerId)}`,
    body,
    undefined,
    'Could not send the offer',
  );
  return sent;
}
