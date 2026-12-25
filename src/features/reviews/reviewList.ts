import type { ListCardTone } from '../../components/list/ListCard';

/**
 * Review lists of admins and sellers. Same filters and words as the website (lib/reviews.js);
 * the server counts them (utils/reviewList.js in the backend).
 */
export type ReviewRole = 'admin' | 'seller';
export type ReviewFilter = 'all' | 'waiting' | 'approved' | 'disapproved' | 'toreply' | 'replied';
export type ReviewKind = 'all' | 'reviews' | 'replies';
export type ReviewCounts = Partial<Record<ReviewFilter, number>>;

/** What a list shows of a review; admins' and sellers' own types both fit. */
export interface ListedReview {
  _id?: string;
  title?: string;
  reviewText?: string;
  avgRating?: number;
  reviewStatus?: string;
  isReply?: boolean;
  createdAt?: string;
  replyReviewId?: string | { reviewStatus?: string };
  UserId?: string | { firstName?: string; lastName?: string };
  productId?: string | { productName?: string; images?: Array<{ imageUrl?: string }> };
}

export interface ReviewListQuery {
  page: number;
  limit: number;
  search?: string;
  filter?: Exclude<ReviewFilter, 'all'>;
  kind?: Exclude<ReviewKind, 'all'>;
  summary: 1;
}

export interface ReviewListPage<T> {
  reviews?: T[];
  totalCount?: number;
  totalPages?: number;
  counts?: ReviewCounts;
}

const FILTERS: Record<ReviewRole, Array<{ value: ReviewFilter; label: string; alert?: boolean; need?: string }>> = {
  admin: [
    { value: 'all', label: 'All' },
    { value: 'waiting', label: 'To Approve', alert: true, need: 'to approve' },
    { value: 'approved', label: 'Approved' },
    { value: 'disapproved', label: 'Not Approved' },
  ],
  seller: [
    { value: 'all', label: 'All' },
    { value: 'toreply', label: 'To Reply', need: 'to reply' },
    { value: 'replied', label: 'Replied' },
  ],
};
export const REVIEW_KINDS: Array<{ value: ReviewKind; label: string }> = [
  { value: 'all', label: 'Reviews and Replies' },
  { value: 'reviews', label: 'Customer Reviews' },
  { value: 'replies', label: 'Seller Replies' },
];

export const reviewFilters = (role: ReviewRole, counts?: ReviewCounts) =>
  FILTERS[role].map((filter) => ({ ...filter, count: counts?.[filter.value] }));

export const reviewProduct = (review: ListedReview) =>
  (typeof review.productId === 'object' && review.productId?.productName?.trim()) || 'Removed listing';

/** null when there is none: the card shows a placeholder. */
export const reviewImage = (review: ListedReview) =>
  (typeof review.productId === 'object' && review.productId?.images?.[0]?.imageUrl?.trim()) || null;

export const reviewWords = (review: ListedReview) =>
  review.reviewText?.trim() || review.title?.trim() || 'No written review';

/** "Kemi Bello · Dec 3, 2026"; a shop's own words start with "Reply by". */
export function reviewBy(review: ListedReview): string {
  const writer = typeof review.UserId === 'object' ? review.UserId : undefined;
  const name = [writer?.firstName, writer?.lastName].map((part) => part?.trim()).filter(Boolean).join(' ');
  const date = review.createdAt
    ? new Date(review.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '';
  return [`${review.isReply ? 'Reply by ' : ''}${name || 'Deleted account'}`, date].filter(Boolean).join(' · ');
}

/** Only what needs a look: nothing for reviews that are approved (admins) or answered (sellers). */
export function reviewStatus(role: ReviewRole, review: ListedReview): { label: string; tone: ListCardTone } | null {
  if (role === 'admin') {
    if (review.reviewStatus === 'Approved') return null;
    return review.reviewStatus === 'Disapproved'
      ? { label: 'Not Approved', tone: 'danger' }
      : { label: 'To Approve', tone: 'warning' };
  }
  if (!review.replyReviewId) return { label: 'To Reply', tone: 'warning' };
  const answer = typeof review.replyReviewId === 'object' ? review.replyReviewId.reviewStatus : undefined;
  if (answer === 'Pending') return { label: 'Reply Waiting for Approval', tone: 'neutral' };
  return answer === 'Disapproved' ? { label: 'Reply Not Approved', tone: 'danger' } : null;
}
