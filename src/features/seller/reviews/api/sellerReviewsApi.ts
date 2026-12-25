import { getReviewById } from '../../../../services/api/reviewsApi';
import { apiGet } from '../../../../services/api/request';
import type { ReviewListPage, ReviewListQuery } from '../../../reviews/reviewList';
import type { SellerReviewDetail, SellerReviewListItem } from '../types/sellerReview';

/** GET /reviews/seller/{sellerId}?page= — the shop's approved reviews, with search, filters and counts. */
export async function getSellerReviewsPage(
  sellerId: string,
  query: ReviewListQuery,
): Promise<ReviewListPage<SellerReviewListItem>> {
  const { data, ...found } = await apiGet<ReviewListPage<SellerReviewListItem> & { data?: SellerReviewListItem[] }>(
    `/reviews/seller/${encodeURIComponent(sellerId)}`,
    { params: { ...query } },
    'Failed to load seller reviews',
  );
  return { ...found, reviews: data };
}

/** GET /reviews/{reviewId} — same endpoint as web seller review detail. */
export async function getSellerReviewDetail(reviewId: string): Promise<SellerReviewDetail> {
  return getReviewById(reviewId);
}
