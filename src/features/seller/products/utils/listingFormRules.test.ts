import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createEmptyStandardProductForm } from '../types/standardProductForm';
import {
  aiListingMode,
  discountCodeError,
  duplicateVariationIndex,
  listingCurrencyChoices,
  listingFormSnapshot,
  normalizeDiscountCode,
  normalizeVariationInventory,
  refusalReasons,
  savedListingCurrency,
  variationPhoto,
} from './listingFormRules';
import { validateVariationRows } from './customizableProductValidation';
import { validateStandardProductStep } from './standardProductValidation';
import { buildStandardProductPayload } from './standardProductPayload';

describe('discount', () => {
  it('is optional, and 1 to 100 when given (web normalizeDiscountCode)', () => {
    assert.equal(discountCodeError(''), undefined);
    assert.equal(discountCodeError('10'), undefined);
    assert.equal(discountCodeError('100'), undefined);
    assert.equal(discountCodeError('101'), 'Type a number from 1 to 100');
    assert.equal(discountCodeError('0'), 'Type a number from 1 to 100');
    assert.equal(discountCodeError('abc'), 'Type a number from 1 to 100');
  });
  it('a cleared discount is sent as "" so the saved one comes off', () => {
    assert.equal(normalizeDiscountCode(''), '');
    assert.equal(normalizeDiscountCode('15'), '15');
    assert.equal(normalizeDiscountCode('150'), '');
    const payload = buildStandardProductPayload({ ...createEmptyStandardProductForm(), discountCode: '' }, [], 's1', 1);
    assert.equal(payload.discountCode, '');
  });
});

describe('optional search fields and customs code', () => {
  it('the additional step passes with them empty', () => {
    assert.deepEqual(validateStandardProductStep('additional', createEmptyStandardProductForm(), []), {});
  });
});

describe('currency', () => {
  it('a listing saved without a currency is CAD', () => {
    assert.equal(savedListingCurrency(undefined), 'cad');
    assert.equal(savedListingCurrency(''), 'cad');
  });
  it('new listings have no picker; an older one keeps its currency or moves to NGN', () => {
    assert.equal(listingCurrencyChoices(undefined), null);
    assert.equal(listingCurrencyChoices('ngn'), null);
    assert.deepEqual(listingCurrencyChoices('')?.map((c) => c.value), ['cad', 'ngn']);
    assert.deepEqual(listingCurrencyChoices('GHS')?.map((c) => c.value), ['ghs', 'ngn']);
  });
});

describe('videos', () => {
  it('new listings send none, saved ones send their own back', () => {
    assert.deepEqual(buildStandardProductPayload(createEmptyStandardProductForm(), [], 's1', 1).videos, []);
    const form = { ...createEmptyStandardProductForm(), savedVideos: [{ videoUrl: 'v.mp4' }] };
    assert.deepEqual(buildStandardProductPayload(form, [], 's1', 1).videos, [{ videoUrl: 'v.mp4' }]);
  });
});

describe('options', () => {
  const row = (fields: Record<string, string>) => ({
    id: Math.random().toString(),
    inventory: 'In Stock',
    quantity: '2',
    price: '10',
    currencyPrice: '',
    image: '',
    ...fields,
  });

  it('saved stock words map to the picker', () => {
    assert.equal(normalizeVariationInventory('InStock'), 'In Stock');
    assert.equal(normalizeVariationInventory('OutOffStock'), 'Out of Stock');
    assert.equal(normalizeVariationInventory('Out of Stock'), 'Out of Stock');
    assert.equal(normalizeVariationInventory(''), '');
  });
  it('a saved "InStock" row is valid, its photo is optional, and quantity is a whole number', () => {
    assert.deepEqual(validateVariationRows([row({ Size: 'S', inventory: 'InStock' })], ['Size'], false, true), {});
    assert.equal(validateVariationRows([row({ Size: 'S', quantity: '1.5' })], ['Size'], false)[0].quantity, 'Use whole numbers only');
    assert.equal(validateVariationRows([row({ Size: 'S', quantity: '' })], ['Size'], false)[0].quantity, 'Required');
    assert.deepEqual(validateVariationRows([row({ Size: 'S', inventory: 'Out of Stock', quantity: '' })], ['Size'], false), {});
  });
  it('two rows with the same choices are refused', () => {
    const rows = [row({ Size: 'S', Colour: 'Red' }), row({ Size: 's ', Colour: 'red' }), row({ Size: 'M', Colour: 'Red' })];
    assert.equal(duplicateVariationIndex(rows, 1, ['Size', 'Colour']), 0);
    assert.equal(duplicateVariationIndex(rows, 2, ['Size', 'Colour']), -1);
    const errors = validateVariationRows(rows, ['Size', 'Colour'], false);
    assert.equal(errors[1].Size, 'You already have this attribute. Change one of its choices.');
    assert.equal(errors[0], undefined);
  });
  it('an option without a photo, or with one taken off, shows the main photo', () => {
    assert.equal(variationPhoto('', ['a.jpg', 'b.jpg']), 'a.jpg');
    assert.equal(variationPhoto('b.jpg', ['a.jpg', 'b.jpg']), 'b.jpg');
    assert.equal(variationPhoto('gone.jpg', ['a.jpg']), 'a.jpg');
    assert.equal(variationPhoto('old.jpg', ['a.jpg'], ['old.jpg']), 'old.jpg');
  });
});

describe('AI listing helper', () => {
  it('photos only, keywords only, or both', () => {
    assert.equal(aiListingMode(0, '', 3), null);
    assert.equal(aiListingMode(0, 'ab', 3), null);
    assert.equal(aiListingMode(0, 'linen runner', 3), 'keywords');
    assert.equal(aiListingMode(2, 'linen runner', 3), null);
    assert.equal(aiListingMode(3, '', 3), 'photos');
    assert.equal(aiListingMode(3, 'linen', 3), 'photos');
  });
});

describe('form changes and refusal reasons', () => {
  it('a change since opening is seen', () => {
    const form = createEmptyStandardProductForm();
    const opened = listingFormSnapshot(form, [{ imageUrl: 'a.jpg', altText: '' }]);
    assert.equal(listingFormSnapshot({ ...form }, [{ imageUrl: 'a.jpg', altText: '' }]), opened);
    assert.notEqual(listingFormSnapshot({ ...form, productName: 'Mug' }, [{ imageUrl: 'a.jpg', altText: '' }]), opened);
    assert.notEqual(listingFormSnapshot(form, []), opened);
  });
  it('reasons in the order picked, unknown ones left out', () => {
    const list = [{ id: 'blurry', title: 'Blurry' }, { id: 'price', title: 'Price' }];
    assert.deepEqual(refusalReasons(['price', 'nope', 'blurry'], list).map((r) => r.id), ['price', 'blurry']);
  });
});
