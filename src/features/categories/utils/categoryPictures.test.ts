import assert from 'node:assert/strict';
import { test } from 'node:test';

import { categoryPictures, subCategoryPictures } from './categoryPictures';

const COLLAGE = '/assets/categoriesoverview/Group_42614.png';
const SITE = '/assets/Sub-Category%20Images/earrings.jpg';
const PHOTO = 'https://api.test/product.webp';
const photos = new Map([['2', PHOTO]]);
const earrings = { _id: '1', slug: 'earrings' };
const watches = { _id: '2', slug: 'watches' };

test('a subcategory: admin image, website picture, product photo', () => {
  assert.deepEqual(subCategoryPictures({ ...earrings, image: ' /own.webp ' }, photos), ['/own.webp', SITE]);
  assert.deepEqual(subCategoryPictures(watches, photos), [PHOTO]);
  assert.deepEqual(subCategoryPictures({ _id: '3', slug: 'new' }, photos), []);
});

test('a category: its own image first, the old collage last', () => {
  const subs = [watches, earrings, { _id: '3', slug: 'x', image: '/sub.webp' }];
  assert.deepEqual(categoryPictures({ image: '/own.webp' }, subs, photos), ['/own.webp', '/sub.webp', SITE, PHOTO]);
  assert.deepEqual(categoryPictures({ image: COLLAGE }, [watches], photos), [PHOTO, COLLAGE]);
  assert.deepEqual(categoryPictures({}, [], photos), []);
});

test('an old small picture on a subcategory loses to the sharp ones', () => {
  const small = '/assets/categoriesoverview/Elegant_Bands.png';
  assert.deepEqual(categoryPictures({}, [{ ...earrings, image: small }], photos), [SITE, small]);
  assert.deepEqual(categoryPictures({}, [{ ...watches, image: small }], photos), [PHOTO, small]);
});
