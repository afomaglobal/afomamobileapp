import assert from 'node:assert/strict';
import { test } from 'node:test';

import { attributeCount, attributeRows, nameProblem } from './attributeList';

test('rows keep their saved place, and search finds them', () => {
  assert.deepEqual(attributeRows(['Size', '', null, 'Colour']), [
    { name: 'Size', index: 0 },
    { name: 'Colour', index: 3 },
  ]);
  assert.deepEqual(attributeRows(['Size', '', 'Colour'], ' COL '), [{ name: 'Colour', index: 2 }]);
  assert.deepEqual([attributeCount(1), attributeCount(2)], ['1 attribute', '2 attributes']);
});

test('a name must be new', () => {
  const rows = attributeRows(['Size', 'Colour']);
  assert.equal(nameProblem('  ', rows), 'Enter a name.');
  assert.match(nameProblem('size ', rows), /already in your list/);
  assert.match(nameProblem('Scent', rows, ['scent']), /available from AFOMA/);
  assert.match(nameProblem('x'.repeat(41), rows), /40 characters/);
  assert.equal(nameProblem('SIZE', rows, [], rows[0]), '', 'its own name, written differently');
});
