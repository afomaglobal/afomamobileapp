import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { PayoutCommissionDetail } from '../types/payoutCommission';
import { getGetPaidStatusMessage, resolveGetPaidUiState } from './getPaidState';

const stateOf = (commission: PayoutCommissionDetail) => resolveGetPaidUiState('id', commission, false, null);

test('only a payout still to collect offers the form', () => {
  assert.equal(stateOf({ payoutStatus: 'Pending' }), 'actionable');
  assert.equal(stateOf({ payoutStatus: 'Pending', onHold: true }), 'on_hold');
  assert.equal(stateOf({ payoutStatus: 'InProcess', isPayout: true }), 'in_process');
  assert.equal(stateOf({ payoutStatus: 'Paid', isPayout: true }), 'paid');
  assert.equal(stateOf({ payoutStatus: 'Cancelled' }), 'cancelled');
  assert.equal(stateOf({ payoutStatus: 'Canceled' }), 'cancelled');
});

test('each state has its own message', () => {
  assert.match(getGetPaidStatusMessage('paid', null).title, /Been Paid/);
  assert.match(getGetPaidStatusMessage('on_hold', null).body, /cancelled or returned/);
  assert.equal(getGetPaidStatusMessage('contact_support', 'This link has expired').body, 'This link has expired');
});
