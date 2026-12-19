import type { Seller } from '../types/seller';
import { apiDelete, apiGet, apiPost } from './request';

export interface FollowedShop {
  followedAt?: string;
  /** False while the shop is closed or paused. */
  isOpen: boolean;
  shop: Seller;
}

/** GET /follows — shops the signed-in user follows, newest first */
export function getFollowedShops(): Promise<FollowedShop[]> {
  return apiGet<FollowedShop[]>('/follows', undefined, 'Failed to load the shops you follow');
}

/** POST /follows/:sellerId */
export function followShop(sellerId: string): Promise<{ following: boolean }> {
  return apiPost(`/follows/${encodeURIComponent(sellerId)}`, {}, undefined, 'Could not follow this shop');
}

/** DELETE /follows/:sellerId */
export function unfollowShop(sellerId: string): Promise<{ following: boolean }> {
  return apiDelete(`/follows/${encodeURIComponent(sellerId)}`, undefined, 'Could not unfollow this shop');
}

/** GET /follows/count/:sellerId — null while the shop has few followers */
export async function getShopFollowerCount(sellerId: string): Promise<number | null> {
  const { count } = await apiGet<{ count: number | null }>(`/follows/count/${encodeURIComponent(sellerId)}`);
  return count;
}

/** GET /follows/my-shop/count — the seller's own exact number */
export async function getMyFollowerCount(): Promise<number> {
  const { count } = await apiGet<{ count: number }>('/follows/my-shop/count');
  return count;
}
