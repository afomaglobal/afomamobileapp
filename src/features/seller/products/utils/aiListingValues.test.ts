import assert from 'node:assert/strict';
import test from 'node:test';

import { aiValuesForForm } from './aiListingValues';

const ai = {
  productName: 'Ankara Tote Bag',
  description: 'Hand-sewn tote.',
  categoryId: '',
  subCategoryId: 'sub1',
  commodityCode: '',
  inventory: 'InStock',
};

test('a new listing takes every AI field', () => {
  assert.deepEqual(aiValuesForForm(ai, false), ai);
});

test('editing keeps the stock state and anything the AI left empty', () => {
  assert.deepEqual(aiValuesForForm(ai, true), {
    productName: 'Ankara Tote Bag',
    description: 'Hand-sewn tote.',
    subCategoryId: 'sub1',
  });
});

test('editing never touches price, currency or package fields the AI did not send', () => {
  const current = { productName: 'Old', price: '5000', currency: 'cad', weight: '1.2' };
  const merged = { ...current, ...aiValuesForForm<typeof current & typeof ai>(ai, true) };
  assert.equal(merged.price, '5000');
  assert.equal(merged.currency, 'cad');
  assert.equal(merged.weight, '1.2');
  assert.equal(merged.productName, 'Ankara Tote Bag');
});
