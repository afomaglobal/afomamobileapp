import assert from 'node:assert/strict';
import { it } from 'node:test';

import { shipmentProblemText } from './adminShipmentProblem';

it('a clear refusal: the reason, and book again', () => {
  const text = shipmentProblemText({ sellerId: '1', carrier: 'Fez Delivery', seller: "Ada's Bags", reason: 'Insufficient wallet balance.' });
  assert.equal(text.title, "Fez Delivery Couldn't Be Booked");
  assert.equal(text.reason, 'Reason: Insufficient wallet balance.');
  assert.match(text.confirm, /items from Ada's Bags/);
  assert.equal(text.confirmLabel, 'Create Shipment');
});

it('no clear answer: check with the courier before booking again', () => {
  const text = shipmentProblemText({ sellerId: '1', carrier: 'DHL', maybeBooked: true });
  assert.equal(text.reason, 'No reason was saved.');
  assert.match(text.advice, /Check your DHL account first/);
  assert.match(text.confirm, /NOT in your DHL account/);
});
