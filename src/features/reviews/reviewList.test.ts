import assert from 'node:assert/strict';
import test from 'node:test';

import { reviewBy, reviewFilters, reviewImage, reviewProduct, reviewStatus, reviewWords } from './reviewList';

test('counts come from the server', () => {
  const words = (role: 'admin' | 'seller') =>
    reviewFilters(role, { all: 5, waiting: 2, approved: 2, disapproved: 1, toreply: 4, replied: 1 }).map((filter) => [
      filter.label,
      filter.count,
    ]);
  assert.deepEqual(words('admin'), [['All', 5], ['To Approve', 2], ['Approved', 2], ['Not Approved', 1]]);
  assert.deepEqual(words('seller'), [['All', 5], ['To Reply', 4], ['Replied', 1]]);
  assert.equal(reviewFilters('seller')[0].count, undefined);
});

test('a card only has a label when something needs a look', () => {
  const label = (role: 'admin' | 'seller', review: Parameters<typeof reviewStatus>[1]) =>
    reviewStatus(role, review)?.label ?? null;
  assert.deepEqual(
    ['Approved', 'Pending', 'Disapproved'].map((status) => label('admin', { reviewStatus: status })),
    [null, 'To Approve', 'Not Approved'],
  );
  const answered = (status: string) => ({ replyReviewId: { reviewStatus: status } });
  assert.deepEqual(
    [{}, answered('Pending'), answered('Disapproved'), answered('Approved'), { replyReviewId: 'r2' }].map((review) =>
      label('seller', review),
    ),
    ['To Reply', 'Reply Waiting for Approval', 'Reply Not Approved', null, null],
  );
});

test('the product, who wrote it and the words', () => {
  const review = {
    UserId: { firstName: 'Kemi', lastName: 'Bello' },
    productId: { productName: 'Clay Mug', images: [{ imageUrl: 'https://x.test/mug.webp' }] },
    createdAt: '2026-12-03T12:00:00Z',
    title: 'Lovely',
  };
  assert.deepEqual(
    [reviewProduct(review), reviewImage(review), reviewBy(review), reviewWords(review)],
    ['Clay Mug', 'https://x.test/mug.webp', 'Kemi Bello · Dec 3, 2026', 'Lovely'],
  );
  const bare = { isReply: true, productId: 'p1' };
  assert.deepEqual(
    [reviewProduct(bare), reviewImage(bare), reviewBy(bare), reviewWords(bare)],
    ['Removed listing', null, 'Reply by Deleted account', 'No written review'],
  );
});
