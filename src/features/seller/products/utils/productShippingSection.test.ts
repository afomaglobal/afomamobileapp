import assert from 'node:assert/strict';
import test from 'node:test';

import { createEmptyCustomizableProductForm } from '../types/customizableProductForm';
import { createEmptyStandardProductForm } from '../types/standardProductForm';
import { buildCustomizableProductPayload } from './customizableProductPayload';
import { validateCustomizableProductStep } from './customizableProductValidation';
import { savedProductShipping } from './productShippingSection';
import { buildStandardProductPayload } from './standardProductPayload';
import { validateStandardProductStep } from './standardProductValidation';

const NONE = { freeDelivery: false, handlingFee: '', additionalCost: '' };
const pick = (p: { freeDelivery: boolean; handlingFee: unknown; additionalCost: unknown }) => ({
  freeDelivery: p.freeDelivery,
  handlingFee: p.handlingFee,
  additionalCost: p.additionalCost,
});

test('new products save without shipping settings of their own', () => {
  assert.deepEqual(pick(buildStandardProductPayload(createEmptyStandardProductForm(), [], 's1', 0.0009)), NONE);
  assert.deepEqual(pick(buildCustomizableProductPayload(createEmptyCustomizableProductForm(), [], 's1', 0.0009)), NONE);
});

test('editing keeps the saved settings, even when the currency changes', () => {
  const saved = { freeDelivery: true, handlingFee: 12.3456, additionalCost: 4.5 };
  const standard = { ...createEmptyStandardProductForm(), currency: 'usd', savedShipping: savedProductShipping(saved) };
  const custom = { ...createEmptyCustomizableProductForm(), currency: 'usd', savedShipping: savedProductShipping(saved) };

  assert.deepEqual(pick(buildStandardProductPayload(standard, [], 's1', 1.37)), saved);
  assert.deepEqual(pick(buildCustomizableProductPayload(custom, [], 's1', 1.37)), saved);
});

test('incomplete saved settings never block the hidden step', () => {
  const incomplete = { isCustomShipping: true, freeDelivery: true, dispatchDays: '2' };
  const packed = { ...incomplete, weight: '1', length: '1', width: '1', height: '1' };

  assert.deepEqual(validateStandardProductStep('shipping', { ...createEmptyStandardProductForm(), ...packed }, []), {});
  assert.deepEqual(validateCustomizableProductStep('shipping', { ...createEmptyCustomizableProductForm(), ...incomplete }, []), {});
});
