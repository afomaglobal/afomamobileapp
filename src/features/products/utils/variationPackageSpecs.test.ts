import assert from 'node:assert/strict';
import test from 'node:test';

import {
  switchPackageSpecs,
  variationsPackageSpecBody,
  formatPackageSpec,
  isPackageSpecComplete,
  isPackageSpecSameForAll,
  packageSpecErrors,
  packageSummaryForVariation,
  savedPackageSpecFor,
} from './variationPackageSpecs';

const PRODUCT = {
  packageSpecSameForAll: false,
  weight: 9,
  height: 9,
  length: 9,
  width: 9,
  variationPackageSpecs: [{ attributes: { Size: 's ' }, weight: 1.5, height: 5, length: 20, width: 10 }],
};

test('older listings use one specification for all', () => {
  assert.equal(isPackageSpecSameForAll({}), true);
  assert.equal(isPackageSpecSameForAll(PRODUCT), false);
});

test('a variation finds its saved specification, ignoring case and spaces', () => {
  assert.deepEqual(savedPackageSpecFor(PRODUCT, { Size: 'S' }), {
    weight: '1.5',
    height: '5',
    length: '20',
    width: '10',
  });
  assert.equal(savedPackageSpecFor(PRODUCT, { Size: 'L' }), null);
  assert.equal(savedPackageSpecFor(PRODUCT, { Size: 'S', Colour: 'Red' }), null, 'all options must match');
});

test('validation', () => {
  assert.deepEqual(packageSpecErrors({ weight: '', height: 'abc', length: '0', width: '2' }), {
    weight: 'Required',
    height: 'Please enter numbers only',
    length: 'Length must be greater than 0',
  });
  assert.equal(isPackageSpecComplete({ weight: '1', height: '2', length: '3', width: '4' }), true);
});

test('view summary: the variation’s own, else the product’s when one for all', () => {
  assert.equal(packageSummaryForVariation(PRODUCT, { Size: 'S' }), '1.5 kg · 20 × 10 × 5 cm');
  assert.equal(packageSummaryForVariation(PRODUCT, { Size: 'L' }), '');
  assert.equal(
    packageSummaryForVariation({ ...PRODUCT, packageSpecSameForAll: true, variationPackageSpecs: [] }, { Size: 'L' }),
    '9 kg · 9 × 9 × 9 cm',
  );
  assert.equal(formatPackageSpec({}), '');
});

const FULL = { weight: '1', height: '2', length: '3', width: '4' };
const EMPTY = { weight: '', height: '', length: '', width: '' };

test('turning off: rows without a specification start with the shared one', () => {
  const own = { ...FULL, weight: '7' };
  const { rowSpecs } = switchPackageSpecs({
    sameForAll: false,
    sharedSpec: FULL,
    rowSpecs: { a: EMPTY, b: own },
    rowIds: ['a', 'b', 'c'],
  });
  assert.deepEqual(rowSpecs, { a: FULL, b: own, c: FULL });
});

test('turning on: empty shared fields take a row’s specification; filled ones stay', () => {
  const rows = { a: EMPTY, b: FULL };
  assert.deepEqual(
    switchPackageSpecs({ sameForAll: true, sharedSpec: EMPTY, rowSpecs: rows, rowIds: ['a', 'b'] }).sharedSpec,
    FULL,
  );
  const kept = { ...FULL, weight: '9' };
  assert.deepEqual(
    switchPackageSpecs({ sameForAll: true, sharedSpec: kept, rowSpecs: rows, rowIds: ['a', 'b'] }).sharedSpec,
    kept,
  );
});

test('save body: the shared specification only when it applies to all', () => {
  assert.deepEqual(variationsPackageSpecBody(true, FULL), { packageSpecSameForAll: true, ...FULL });
  assert.deepEqual(variationsPackageSpecBody(false, FULL), { packageSpecSameForAll: false });
});
