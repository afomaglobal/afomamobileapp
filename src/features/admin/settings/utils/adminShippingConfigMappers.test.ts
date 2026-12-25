import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildShippingConfigSavePayload,
  mapApiMatrixToUiMap,
  migrateMatrixForTierChange,
  tierSurcharges,
  validateAdminShippingTierNameUnique,
} from './adminShippingConfigMappers';

const tiers = [
  { tierName: 'Africa', countires: ['Nigeria'] },
  { tierName: 'Europe', countires: ['France'] },
];
const matrix = mapApiMatrixToUiMap([
  { from: 'Africa', to: 'Europe', surcharge: 5 },
  { from: 'Europe', to: 'Africa', surcharge: 8 },
]);

describe('shipping matrix', () => {
  it('a renamed tier keeps its surcharges, and every pair is saved', () => {
    const renamed = [{ ...tiers[0], tierName: 'West Africa' }, tiers[1]];
    const saved = buildShippingConfigSavePayload({
      configId: 'm1',
      tiers: renamed,
      matrix: migrateMatrixForTierChange(tiers, renamed, matrix, 0),
    });
    assert.equal(saved._id, 'm1');
    assert.deepEqual(
      saved.matrix.map((m) => [m.from, m.to, m.surcharge]),
      [['West Africa', 'West Africa', 0], ['West Africa', 'Europe', 5], ['Europe', 'West Africa', 8], ['Europe', 'Europe', 0]],
    );
  });
  it('surcharges in short', () => {
    assert.deepEqual(tierSurcharges('Africa', tiers, matrix), { value: 'CAD 5.00', hint: 'to 1 tier' });
    assert.deepEqual(tierSurcharges('Africa', tiers, { Africa: { Africa: '2', Europe: '5' } }), {
      value: 'CAD 2.00 to CAD 5.00',
      hint: 'to 2 tiers',
    });
    assert.deepEqual(tierSurcharges('Africa', tiers, { Africa: { Europe: '' } }), { value: 'No surcharge' });
  });
  it('two tiers cannot share a name', () => {
    assert.ok(validateAdminShippingTierNameUnique({ tierName: ' europe ', countires: [] }, tiers, 0));
    assert.equal(validateAdminShippingTierNameUnique(tiers[0], tiers, 0), null);
  });
});
