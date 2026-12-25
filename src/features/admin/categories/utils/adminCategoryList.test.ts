import '../../../../testing/nativeStub';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { categoryActions, categoryRows, insideText, pathText, visibleCategories } from './adminCategoryList';

const lists = {
  parents: [
    { _id: 'p2', name: 'Beauty', slug: 'beauty' },
    { _id: 'p1', name: 'Fashion', slug: 'fashion', sortOrder: 1 },
    { _id: 'p3', name: 'Hair Services', slug: 'hair', vertical: 'service' },
  ],
  subs: [
    { _id: 's1', name: 'Dresses', slug: 'dresses', parent: { _id: 'p1' } },
    { _id: 's2', name: 'Bags', slug: 'bags', parent: 'p1' },
  ],
  children: [{ _id: 'c1', name: 'Maxi', slug: 'maxi', SubCategory: { _id: 's1' } }],
};
const rows = categoryRows(lists, 'product');
const row = (id: string) => rows.find((r) => r._id === id)!;

test('each level lists what is inside, in menu order', () => {
  const at = (id: string, search = '') => visibleCategories(rows, id, search).map((r) => r.name);
  assert.deepEqual([at(''), at('p1'), at('s1'), at('p2')], [['Fashion', 'Beauty'], ['Bags', 'Dresses'], ['Maxi'], []]);
  assert.deepEqual(rows.map(insideText), ['2 subcategories', 'No child categories yet', '1 child category', '', 'No subcategories yet']);
  assert.deepEqual(at('p2', ' MAX '), ['Maxi'], 'search looks everywhere');
  assert.equal(pathText(row('c1')), 'in Fashion › Dresses');
  assert.deepEqual(categoryRows(lists, 'service').map((r) => r.name), ['Hair Services']);
});

test('what can be done depends on the level', () => {
  const labels = (id: string) => categoryActions(row(id)).map((a) => a.label);
  assert.deepEqual(labels('p1'), ['View Subcategories', 'Add Subcategory', 'Edit Category', 'Delete Category']);
  assert.deepEqual(labels('s1'), [
    'View Child Categories', 'Add Child Category', 'Edit Subcategory', 'Move Subcategory', 'Delete Subcategory',
  ]);
  assert.deepEqual(labels('c1'), ['Edit Child Category', 'Move Child Category', 'Delete Child Category']);
});
