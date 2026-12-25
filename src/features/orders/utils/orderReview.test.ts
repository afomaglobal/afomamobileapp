import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CartLineItem } from '../../../services/types/cart';
import type { Review } from '../../../services/types/review';
import { canReview, ownReview, reviewBody, reviewProblem, reviewVariation, writtenOf } from './orderReview';

const line = (product = {}, more = {}) =>
  ({ productData: { _id: 'p1', productType: 'Standard', seller: { _id: 's1' }, ...product }, ...more }) as unknown as CartLineItem;
const written = { title: ' Lovely ', reviewText: ' Great glaze ', value: 5, quality: 4, price: 3 };

test('an item can be reviewed once it is on its way, as on the website', () => {
  const at = (shippingStatus: string) => canReview(line({ shippingStatus }), { status: 'Processing' });
  assert.deepEqual(['', 'Processing', 'Dispatch', 'Delivered', 'Cancelled', 'Returned'].map(at), [false, false, true, true, false, false]);
  assert.equal(canReview(line({ productType: 'Downloadable' }), { status: 'Pending' }), true);
});

test('options that were bought are part of what is reviewed', () => {
  const selectedVariations = [{ attributeValue: 'Blue' }, { attributeValue: 'Extra Large' }];
  assert.equal(reviewVariation(line({ productType: 'Customizable' }, { selectedVariations })), 'p1_Blue_ExtraLarge');
  assert.equal(reviewVariation(line({}, { selectedVariations })), '');
});

test('finds the review written before, whether or not its writer is filled in', () => {
  const reviews = [{ _id: 'r1', UserId: { _id: 'u2' } }, { _id: 'r2', UserId: { _id: 'u1' }, title: 'Nice', value: 4 }] as Review[];
  assert.equal(ownReview(reviews, 'u1')?._id, 'r2');
  assert.equal(ownReview([{ _id: 'r3', UserId: 'u1' }], 'u1')?._id, 'r3');
  assert.equal(ownReview([{ _id: 'r4' }], undefined), undefined);
  assert.deepEqual(writtenOf(reviews[1]), { title: 'Nice', reviewText: '', value: 4, quality: 0, price: 0 });
});

test('says what is missing, and sends what the server needs', () => {
  assert.match(reviewProblem({ ...written, price: 0 }), /stars/);
  assert.match(reviewProblem({ ...written, title: ' ' }), /title/);
  assert.match(reviewProblem({ ...written, reviewText: '' }), /few words/);
  assert.equal(reviewProblem(written), '');
  const body = { title: 'Lovely', reviewText: 'Great glaze', value: 5, quality: 4, price: 3, variationId: '', productId: 'p1', sellerId: 's1', UserId: 'u1' };
  assert.deepEqual(reviewBody(line(), written, 'u1'), body);
  assert.deepEqual(reviewBody(line({ seller: 's1' }), written, 'u1'), body);
});
