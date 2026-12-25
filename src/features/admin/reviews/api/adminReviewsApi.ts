import { apiGet, apiPut } from '../../../../services/api/request';
import type { ReviewListPage, ReviewListQuery } from '../../../reviews/reviewList';
import type {
  AdminReviewDetailRecord,
  AdminReviewListItem,
  UpdateAdminReviewStatusApiResponse,
  UpdateAdminReviewStatusPayload,
  AdminReviewStatusUpdateResult,
} from '../types/adminReviews';

/** GET /reviews?page= — one page of reviews and seller replies, with search, filters and counts (admins only). */
export async function getAdminReviewsPage(query: ReviewListQuery): Promise<ReviewListPage<AdminReviewListItem>> {
  return apiGet<ReviewListPage<AdminReviewListItem>>('/reviews', { params: { ...query } }, 'Failed to load reviews');
}

/** GET /reviews/:id — unpopulated id references. */
export async function getAdminReviewById(reviewId: string): Promise<AdminReviewDetailRecord> {
  return apiGet<AdminReviewDetailRecord>(
    `/reviews/${encodeURIComponent(reviewId)}`,
    undefined,
    'Failed to load review',
  );
}

/**
 * PUT /reviews/:id/update-status
 * Parses `{ message, Data }` and returns the updated review record only.
 */
export async function updateAdminReviewStatus(
  reviewId: string,
  newStatus: string,
): Promise<AdminReviewStatusUpdateResult> {
  const payload: UpdateAdminReviewStatusPayload = { newStatus };

  const response = await apiPut<UpdateAdminReviewStatusApiResponse>(
    `/reviews/${encodeURIComponent(reviewId)}/update-status`,
    payload,
    undefined,
    'Failed to update review status',
  );

  const review = response.Data;
  if (!review?._id) {
    throw new Error('Review status update did not return review data');
  }

  return {
    message: response.message,
    review,
  };
}
