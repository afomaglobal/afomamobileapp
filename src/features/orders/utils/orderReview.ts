import type { CreateReviewRequest, Review } from '../../../services/types/review';
import type { CartLineItem } from '../../../services/types/cart';
import { itemState, type PageOrder } from './orderProgress';

/** Reviews written from an order. Same rules as the website (components/orders/ReviewItem.jsx). */

export const STAR_ROWS = [
  { key: 'value', label: 'Value' },
  { key: 'quality', label: 'Quality' },
  { key: 'price', label: 'Price' },
] as const;

export interface WrittenReview {
  title: string;
  reviewText: string;
  /** 0: not chosen yet. */
  value: number;
  quality: number;
  price: number;
}

/** Bought and received (or on its way), so there is something to say about it. */
export const canReview = (line: CartLineItem, order: PageOrder) =>
  Boolean(line.productData?._id) && ['shipped', 'delivered', 'completed', 'ready'].includes(itemState(line, order).key);

/** Options bought ("Blue", "Extra Large") are part of what is reviewed. '' for a product without options. */
export function reviewVariation({ productData, selectedVariations }: CartLineItem): string {
  if (productData?.productType !== 'Customizable' || !selectedVariations?.length) return '';
  const options = selectedVariations.map((v) => String(v.attributeValue).replace(/\s+/g, ''));
  return [productData._id, ...options].join('_');
}

/** The review this person wrote before. */
export const ownReview = (reviews: Review[], userId?: string) =>
  reviews.find(({ UserId }) => userId && (typeof UserId === 'string' ? UserId : UserId?._id) === userId);

export const writtenOf = (review?: Review): WrittenReview => ({
  title: review?.title ?? '',
  reviewText: review?.reviewText ?? '',
  value: review?.value ?? 0,
  quality: review?.quality ?? 0,
  price: review?.price ?? 0,
});

/** What is still missing, or ''. */
export function reviewProblem({ title, reviewText, value, quality, price }: WrittenReview): string {
  if (![value, quality, price].every((stars) => stars > 0)) return 'Please choose the stars for value, quality and price.';
  if (!title.trim()) return 'Please give your review a title.';
  return reviewText.trim() ? '' : 'Please write a few words.';
}

export function reviewBody(line: CartLineItem, written: WrittenReview, userId: string): CreateReviewRequest {
  const seller = line.productData?.seller as string | { _id?: string } | undefined;
  return {
    ...written,
    title: written.title.trim(),
    reviewText: written.reviewText.trim(),
    variationId: reviewVariation(line),
    productId: line.productData?._id ?? '',
    sellerId: (typeof seller === 'string' ? seller : seller?._id) ?? '',
    UserId: userId,
  };
}
