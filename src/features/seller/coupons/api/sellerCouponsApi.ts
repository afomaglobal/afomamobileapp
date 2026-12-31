import { apiDelete, apiGet, apiPost, apiPut } from '../../../../services/api/request';
import type { LinkOffer } from '../../../affiliate/utils/affiliateLink';
import type { CouponListPage, CouponListQuery } from '../../../coupons/couponList';
import type {
  GetSellerCouponsParams,
  SaveSellerCouponPayload,
  SellerCoupon,
} from '../types/sellerCoupon';

export async function getSellerCouponsPage(
  userId: string,
  params: GetSellerCouponsParams | CouponListQuery = {},
): Promise<CouponListPage<SellerCoupon>> {
  return apiGet<CouponListPage<SellerCoupon>>(
    `/coupon/created-by/${encodeURIComponent(userId)}`,
    { params },
    'Failed to load coupons',
  );
}

/** A page a coupon link can open: `path` on the website. */
export interface CouponLinkPage {
  name: string;
  path: string;
}

/** The seller's coupons they can add to this address; none when the page isn't their shop or product. */
export async function getShopLinkCoupons(address: string): Promise<LinkOffer[]> {
  const path = address.replace(/^https?:\/\/[^/?#]+/i, '').split(/[?#]/)[0] || '/';
  const { coupons } = await apiGet<{ coupons?: LinkOffer[] }>('/coupon/links', { params: { path } }, 'Could not load your coupons.');
  return coupons ?? [];
}

/** The seller's shop and products (at most 20, by name with `search`) that shoppers can open. */
export function getCouponLinkPages(search: string): Promise<{ shop: CouponLinkPage | null; products: CouponLinkPage[] }> {
  return apiGet('/coupon/links/pages', { params: { search } }, 'Could not load your products.');
}

const DEFAULT_PAGE_SIZE = 10;

/** Every page, to choose one from (seller-owned coupon sets are typically small). */
export async function getAllSellerCoupons(userId: string): Promise<SellerCoupon[]> {
  const firstPage = await getSellerCouponsPage(userId, { page: 1, limit: DEFAULT_PAGE_SIZE });
  const totalPages = Math.max(1, firstPage.totalPages ?? 1);
  let coupons = Array.isArray(firstPage.coupons) ? [...firstPage.coupons] : [];

  for (let page = 2; page <= totalPages; page += 1) {
    const response = await getSellerCouponsPage(userId, { page, limit: DEFAULT_PAGE_SIZE });
    if (Array.isArray(response.coupons)) {
      coupons = coupons.concat(response.coupons);
    }
  }

  return coupons;
}

export async function getSellerCoupon(couponId: string): Promise<SellerCoupon> {
  return apiGet<SellerCoupon>(
    `/coupon/${encodeURIComponent(couponId)}`,
    undefined,
    'Failed to load coupon',
  );
}

export async function createSellerCoupon(payload: SaveSellerCouponPayload): Promise<SellerCoupon> {
  return apiPost<SellerCoupon>('/coupon', payload, undefined, 'Failed to create coupon');
}

export async function updateSellerCoupon(
  couponId: string,
  payload: SaveSellerCouponPayload,
): Promise<SellerCoupon> {
  return apiPut<SellerCoupon>(
    `/coupon/${encodeURIComponent(couponId)}`,
    payload,
    undefined,
    'Failed to update coupon',
  );
}

export async function deleteSellerCoupon(couponId: string): Promise<void> {
  await apiDelete<void>(
    `/coupon/${encodeURIComponent(couponId)}`,
    undefined,
    'Failed to delete coupon',
  );
}
