import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createEmptyServiceProductForm } from '../types/serviceProductForm';
import {
  serviceAiValues,
  serviceCategoryFix,
  serviceFormSnapshot,
  withServiceAiImages,
  withServiceAiValues,
} from './serviceFormState';
import { serviceAddOnErrors, serviceAddOnsErrors } from './serviceAddOns';
import { validateServiceProductStep } from './serviceProductValidation';
import { buildServiceProductPayload } from './serviceProductPayload';

const form = (patch = {}) => ({ ...createEmptyServiceProductForm(), ...patch });
const image = (url: string) => ({ id: url, imageUrl: url, fileName: url, altText: '' });

describe('Edit with AI on a service', () => {
  it('keeps only what AI wrote', () => {
    assert.deepEqual(
      serviceAiValues({ productName: ' Braids ', description: '', categoryId: 'c1', suggestedDurationMinutes: 10, suggestedPriceType: 'hourly' }),
      { productName: 'Braids', categoryId: 'c1', durationMinutes: '15' },
    );
  });

  it('merges into the form and leaves the rest', () => {
    const current = form({ productName: 'Old', description: 'Mine', price: '20', categoryId: 'c1', subCategoryId: 's1' });
    const next = withServiceAiValues(current, { productName: 'New', categoryId: 'c1' });
    assert.equal(next.productName, 'New');
    assert.equal(next.description, 'Mine');
    assert.equal(next.price, '20');
    assert.equal(next.subCategoryId, 's1');
    assert.equal(withServiceAiValues(current, { categoryId: 'c2' }).subCategoryId, '');
    assert.equal(withServiceAiValues(current, { categoryId: 'c2', subCategoryId: 's9' }).subCategoryId, 's9');
  });

  it('adds new photos after the current ones', () => {
    const merged = withServiceAiImages([image('a'), image('b')], [image('b'), image('c')]);
    assert.deepEqual(merged.map((entry) => entry.imageUrl), ['a', 'b', 'c']);
  });
});

describe('the service category', () => {
  it('is chosen when there is only one', () => {
    assert.deepEqual(serviceCategoryFix(['s1'], ''), { categoryId: 's1', moved: false });
    assert.equal(serviceCategoryFix(['s1', 's2'], ''), null);
    assert.equal(serviceCategoryFix(['s1', 's2'], 's2'), null);
    assert.equal(serviceCategoryFix([], 'p1'), null);
  });

  it('is cleared, with a warning, when a saved service is in a product category', () => {
    assert.deepEqual(serviceCategoryFix(['s1', 's2'], 'p1', 'p1'), { categoryId: '', moved: true });
    assert.deepEqual(serviceCategoryFix(['s1'], 'p1', 'p1'), { categoryId: 's1', moved: true });
  });
});

describe('unsaved changes', () => {
  it('differ when a field or a photo changes', () => {
    const saved = serviceFormSnapshot(form(), [image('a')]);
    assert.equal(serviceFormSnapshot(form(), [image('a')]), saved);
    assert.notEqual(serviceFormSnapshot(form({ productName: 'x' }), [image('a')]), saved);
    assert.notEqual(serviceFormSnapshot(form(), [image('a'), image('b')]), saved);
  });
});

describe('service checks', () => {
  it('length: whole minutes, at least 15', () => {
    const booking = (durationMinutes: string) => validateServiceProductStep('booking', form({ durationMinutes }), []).durationMinutes;
    assert.equal(booking('10'), 'At least 15 minutes');
    assert.equal(booking('15.5'), 'Use whole numbers only');
    assert.equal(booking('15'), undefined);
  });

  it('add-ons: a name, and a price and minutes only if typed', () => {
    assert.deepEqual(serviceAddOnErrors({ clientId: '1', name: '', price: '', extraMinutes: '', active: true }), { name: 'Fill this in' });
    assert.deepEqual(serviceAddOnErrors({ clientId: '1', name: 'Trim', price: '0', extraMinutes: '', active: true }), {});
    assert.deepEqual(serviceAddOnErrors({ clientId: '1', name: 'Trim', price: 'x', extraMinutes: '5.5', active: true }), {
      price: 'Use numbers only',
      extraMinutes: 'Use whole numbers only',
    });
    const errors = validateServiceProductStep('booking', form({ serviceAddOns: [{ clientId: '1', name: '', price: '5', active: true }] }), []);
    assert.equal(errors['addOn.0.name'], 'Fill this in');
    assert.deepEqual(serviceAddOnsErrors([]), {});
  });

  it('search fields are optional and default to the name and short description', () => {
    const errors = validateServiceProductStep('pricing', form({ price: '10', currency: 'cad' }), []);
    assert.deepEqual(errors, {});
    const payload = buildServiceProductPayload(form({ productName: 'Braids', description: 'Long braids' }), [], 'seller', 1);
    assert.equal(payload.metaTitle, 'Braids');
    assert.equal(payload.metaDesc, 'Long braids');
  });

  it('an update keeps the saved videos', () => {
    const videos = [{ videoUrl: 'v.mp4' }];
    assert.deepEqual(buildServiceProductPayload(form(), [], 'seller', 1, 'Draft', videos).videos, videos);
    assert.deepEqual(buildServiceProductPayload(form(), [], 'seller', 1).videos, []);
  });
});
