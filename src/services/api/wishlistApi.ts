import type { Product } from '../types/product';
import { apiDelete, apiGet, apiPost } from './request';

export interface WishlistRow {
  _id: string;
  product: Product;
  /** Price in CAD when it was saved; missing on older rows. */
  savedPrice?: number;
}

/** GET /wishlist/:userId — newest first, with the full product. */
export function getWishlist(userId: string): Promise<WishlistRow[]> {
  return apiGet<WishlistRow[]>(
    `/wishlist/${encodeURIComponent(userId)}`,
    undefined,
    'Failed to load your wishlist',
  );
}

/** POST /wishlist */
export function addToWishlist(userId: string, productId: string): Promise<unknown> {
  return apiPost('/wishlist', { User: userId, product: productId }, undefined, 'Could not save this item');
}

/** DELETE /wishlist/:userId/:productId */
export function removeFromWishlist(userId: string, productId: string): Promise<unknown> {
  return apiDelete(
    `/wishlist/${encodeURIComponent(userId)}/${encodeURIComponent(productId)}`,
    undefined,
    'Could not remove this item',
  );
}
