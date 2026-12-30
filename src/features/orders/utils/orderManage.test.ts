import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { CartLineItem } from '../../../services/types/cart';
import { pickupFormToDetails, validatePickupForm } from '../../seller/orders/utils/sellerOrderShippingMappers';
import { askText, liveLines, manageProgress, nextStep, shipmentOf, statusChoices } from './orderManage';
import { cancelRule, deliveryOf, itemState, orderProgress, paymentText, shopsOf, type PageOrder } from './orderProgress';

/** The website checks the same rules: tests/manageOrder.test.jsx and tests/myOrder.test.jsx. */
const kano = { _id: 's1', storeTitle: 'Kano Crafts' };
const item = (id: string, shippingStatus?: string, more: object = {}, product: object = {}) =>
  ({
    orderQuantiy: 1,
    productData: { _id: id, productName: `Product ${id}`, productType: 'Standard', seller: kano, shippingStatus, ...product },
    ...more,
  }) as unknown as CartLineItem;
const orderOf = (status: string, cart: CartLineItem[], over: object = {}): PageOrder => ({
  _id: 'o1',
  status,
  cart,
  createdAt: '2026-12-22T10:00:00Z',
  ...over,
});
const names = (order: PageOrder, admin = false) => statusChoices(order, order.cart ?? [], admin).map((c) => c.label);

describe('what a seller or an admin can do with an order', () => {
  it('the statuses an item can get', () => {
    const of = (status: string, admin = false) => names(orderOf('Processing', [item('a', status)]), admin);
    assert.deepEqual(names(orderOf('Pending', [item('a')])), ['Processing', 'Shipped', 'Cancelled']);
    assert.deepEqual(of('Pending'), ['Shipped', 'Cancelled']); // the order says processing
    for (const status of ['Dispatch', 'Delivered', 'Cancelled', 'Returned']) assert.deepEqual(of(status), [], status);
    assert.deepEqual(of('Dispatch', true), ['Pending', 'Processing', 'Delivered', 'Returned', 'Cancelled']);
    assert.deepEqual(of('Cancelled', true), ['Pending', 'Processing', 'Shipped', 'Delivered', 'Returned']);
    assert.equal(itemState(item('a', 'OnHold'), orderOf('Processing', [item('a', 'OnHold')])).label, 'Processing');
    // A cancelled item isn't opened along with the others.
    const part = orderOf('Shipped', [item('a', 'Dispatch'), item('b', 'Cancelled')]);
    assert.ok(statusChoices(part, part.cart!, true).every((choice) => choice.products.map((product) => product.id).join() === 'a'));
  });

  it('bookings and files have one status for the whole order', () => {
    const booking = (status: string) => orderOf(status, [item('b', undefined, {}, { productType: 'Service' })]);
    assert.deepEqual([names(booking('Pending')), nextStep(booking('Pending'))?.label], [['Confirmed', 'Cancelled'], 'Confirm Booking']);
    assert.deepEqual([names(booking('Confirmed'), true), nextStep(booking('Confirmed'))?.label], [['Completed'], 'Mark as Completed']);
    assert.deepEqual([names(booking('Completed')), nextStep(booking('Completed'))], [[], null]);
    const file = orderOf('Pending', [item('f', undefined, {}, { productType: 'Downloadable' })]);
    assert.deepEqual([names(file), names(file, true)], [[], ['Processing', 'Completed', 'Cancelled']]);
  });

  it('the next step is for the item that is furthest behind', () => {
    const next = (admin: boolean, status: string, ...words: string[]) =>
      nextStep(orderOf(status, words.map((word, i) => item(String(i), word))), admin)?.label;
    assert.equal(next(false, 'Shipped', 'Dispatch', 'Pending'), 'Start Processing');
    assert.equal(next(false, 'Shipped', 'Dispatch', 'Processing'), 'Mark as Shipped');
    assert.equal(next(false, 'Shipped', 'Dispatch'), undefined);
    assert.equal(next(true, 'Shipped', 'Dispatch'), 'Mark as Delivered');
    assert.equal(next(true, 'Delivered', 'Dispatch'), undefined);
  });

  it("another shop's item says nothing about these", () => {
    const mine = orderOf('Cancelled', [item('a', 'Pending')], { otherShopsMoved: true });
    assert.equal(itemState(mine.cart![0], mine).label, 'Pending');
    assert.equal(manageProgress(mine).note, 'New order. Get the items ready.');
    assert.match(manageProgress(mine, true).note, /shop hasn't started/);
    assert.equal(itemState(mine.cart![0], { ...mine, otherShopsMoved: false }).label, 'Cancelled');
  });

  it('counts only what still goes on', () => {
    const order = orderOf('Cancelled', [item('a', 'Cancelled'), item('b', 'Processing')]);
    assert.deepEqual(liveLines(order).map((line) => line.productData?._id), ['b']);
    assert.match(manageProgress(order).note, /hand them to the courier\. Some items were cancelled/);
  });

  it('one choice per product, and a warning before cancelling', () => {
    const order = orderOf('Processing', [item('a', 'Processing'), item('a', 'Processing'), item('b', 'Dispatch')]);
    const cancel = statusChoices(order, order.cart!).find((choice) => choice.value === 'Cancelled')!;
    assert.deepEqual(cancel.products.map((product) => product.id), ['a']);
    assert.match(askText(cancel, 1).text, /^You won't be paid for this item/);
    assert.match(askText(cancel, 2, true).text, /^The seller won't be paid for these 2 items/);
  });

  it('knows how a parcel was booked', () => {
    const by = (line: object) => {
      const s = shipmentOf([item('x'), item('a', '', line)]);
      return s && [s.kind, s.pickup, s.invoice, s.lines.length];
    };
    assert.equal(by({}), null);
    assert.deepEqual(by({ shipmentId: '9', shippingService: { carrier_name: 'UPS' } }), ['freightcom', true, false, 1]);
    assert.deepEqual(by({ consignment: [{ carrier: 'Fez Delivery' }], shippingService: { carrier_name: 'Fez Delivery' } }), ['fez', false, false, 1]);
    assert.deepEqual(by({ consignment: [{ label: 'x', extra_label: 'y' }], shippingService: { carrier_name: 'DHL' } }), ['file', true, true, 1]);
    assert.deepEqual(by({ NGShipping: true }), ['afoma', false, false, 1]);
  });

  it('a pickup ends later than it starts', () => {
    const form = { pickupDate: '2026-12-28', readyFrom: '09:00', readyUntil: '12:30', contactName: 'Ada', contactPhone: '+2348031234567' };
    assert.equal(validatePickupForm(form), null);
    assert.match(validatePickupForm({ ...form, readyUntil: '08:00' })!, /later/);
    assert.deepEqual(pickupFormToDetails(form)?.ready_until, { hour: 12, minute: 30 });
  });
});

describe("the buyer's own order", () => {
  it('shows how far it is, item by item', () => {
    const order = orderOf('Shipped', [item('a', 'Dispatch'), item('b', 'Processing', {}, { seller: { _id: 's2', firstName: 'Bola' } })]);
    const { title, note, steps } = orderProgress(order);
    assert.deepEqual([title, note], ['Partly Shipped', 'Part of your order is on its way. 1 of 2 shops has sent its items.']);
    assert.deepEqual(steps?.map((step) => step.done), [true, true, false, false], 'not shipped while a shop still has to send something');
    assert.equal(manageProgress(order, true).note, 'Part of the order is on its way. 1 of 2 shops has sent its items.');
    const rest = orderProgress(orderOf('Shipped', [item('a', 'Delivered'), item('b', 'Dispatch')]));
    assert.deepEqual([rest.title, rest.note], ['Shipped', 'Part of your order has arrived.']);
    assert.equal(steps?.[0].date, 'Dec 22');
    assert.deepEqual(shopsOf(order).map((shop) => shop.lines.length), [1, 1]);
    assert.equal(orderProgress(orderOf('Cancelled', [item('a')])).steps, null);
  });

  it('can be cancelled until something was sent, as on the server', () => {
    const rule = (status: string, ...words: string[]) => cancelRule(orderOf(status, words.map((word, i) => item(String(i), word))));
    assert.deepEqual(rule('Pending', 'Pending'), { allowed: true, reason: '' });
    assert.equal(rule('Processing', 'Dispatch', 'Processing').allowed, false);
    assert.match(rule('Shipped', 'Dispatch').reason, /has been sent/);
    assert.deepEqual(rule('Cancelled', 'Cancelled'), { allowed: false, reason: '' });
  });

  it('says how it was paid and how it travels', () => {
    assert.equal(paymentText({ paymentStatus: 'PaymentDone', paymentMethod: 'stripe' }), 'Paid by card');
    assert.equal(paymentText({ customerPaymentChannel: 'pay_at_venue' }), 'You pay at the venue');
    assert.equal(paymentText({ customerPaymentChannel: 'pay_at_venue' }, false), 'Pays at the venue');
    const dhl = { shippingService: { carrier_name: 'DHL' }, consignment: [{ tracking_number: 77 }] };
    assert.deepEqual(deliveryOf([item('a', '', dhl), item('b', '', dhl)]), { carrier: 'DHL', numbers: ['77'] });
  });
});
