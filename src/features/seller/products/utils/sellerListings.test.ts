import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Product } from '../../../../services/types/product';
import { adminPrice, buyersPay, listingFilters, listingPrice, listingSeller, listingStatus, priceStockChange, priceStockRows, refusedText, stockLine } from './sellerListings';

const mug = { productType: 'Standard', currency: 'ngn', currencyRate: 0.001, price: 18, currencyPrice: 18000, quantity: 12, inventory: 'InStock' } as Product;
const shirt = {
  productType: 'Customizable',
  currency: 'ngn',
  variations: [
    { Size: 'S', Colour: 'Red', price: 5, currencyPrice: '5000', quantity: 4, inventory: 'InStock', packageSpec: { weight: 1 } },
    { Size: 'L', Colour: 'Red', price: 6, currencyPrice: '6000', quantity: 3, inventory: 'OutOffStock' },
  ],
} as Product;
const edit = (product: Product, index: number, fields: object) =>
  priceStockRows(product).map((row, i) => (i === index ? { ...row, ...fields } : row));

describe('seller lists', () => {
  it('services have no stock filter, and counts come from the server', () => {
    assert.ok(!listingFilters('services').some((f) => f.value === 'low'));
    assert.equal(listingFilters('all', { all: 8 })[0].count, 8);
  });
  it('status, price and stock in the same words as the website', () => {
    assert.equal(listingStatus({ productStatus: 'Approved', status: 1 }).label, 'Live');
    assert.equal(listingStatus({ productStatus: 'Approved', status: 0 }).label, 'Hidden');
    assert.equal(listingStatus({ productStatus: 'Pending' }).label, 'Waiting for Approval');
    assert.equal(listingPrice(mug), '₦18,000');
    assert.equal(listingPrice(shirt), 'From ₦5,000');
    assert.equal(listingPrice({ ...shirt, variations: [] }), '—');
    assert.deepEqual(stockLine({ listing: { stock: { left: 0, level: 'out' }, reasons: [] } }), { hint: 'Sold out', tone: 'danger' });
    assert.equal(stockLine({ listing: { stock: { left: 2, level: 'low' }, reasons: [] } }).hint, '2 left');
    assert.equal(stockLine({ listing: { stock: { left: 1200, level: 'ok' }, reasons: [] } }).hint, '1,200 in stock');
    assert.deepEqual([refusedText(2), refusedText(1), refusedText(0)], ['Not approved: 2 things to fix', 'Not approved: 1 thing to fix', 'Not approved']);
    assert.deepEqual(stockLine({ listing: { stock: null, reasons: [] } }), {});
  });
});

describe('admin lists', () => {
  it('same filters, named for the person who approves', () => {
    const filters = listingFilters('all', { waiting: 3 }, true);
    assert.deepEqual(filters.map((f) => f.value), listingFilters('all').map((f) => f.value));
    assert.deepEqual(filters.filter((f) => f.alert).map((f) => [f.label, f.count]), [['To Approve', 3]]);
    assert.equal(listingStatus({ productStatus: 'Review' }, true).label, 'To Approve');
  });
  it("CAD price with the seller's own under it, and the shop's name", () => {
    assert.deepEqual(adminPrice({ ...mug, finalPrice: 16.2 }), { value: 'CAD 16.20', hint: 'Seller: ₦18,000' });
    assert.equal(adminPrice(shirt).value, 'From CAD 5.00');
    assert.deepEqual(adminPrice({ productType: 'Standard', currency: 'cad', price: 9 }), { value: 'CAD 9.00' });
    assert.equal(adminPrice({ productType: 'Customizable', variations: [] }).value, '—');
    assert.equal(listingSeller({ seller: { storeTitle: ' Kano Crafts ', firstName: 'A' } }), 'Kano Crafts');
    assert.equal(listingSeller({ seller: { firstName: 'Ada', lastName: 'O.' } }), 'Ada O.');
    assert.equal(listingSeller({}), '');
  });
});

describe('price and stock sheet', () => {
  it('sends only what changed', () => {
    const before = priceStockRows(mug);
    assert.deepEqual(priceStockChange(before, edit(mug, 0, { price: '18,000' })), { change: null });
    assert.deepEqual(priceStockChange(before, edit(mug, 0, { price: '20,000' })), { change: { price: 20000 } });
    assert.deepEqual(priceStockChange(before, edit(mug, 0, { quantity: '0' })), { change: { quantity: 0 } });
  });
  it('names the option that changed', () => {
    const before = priceStockRows(shirt);
    assert.deepEqual(before.map((row) => [row.name, row.quantity]), [['S / Red', '4'], ['L / Red', '0']]);
    assert.deepEqual(priceStockChange(before, edit(shirt, 1, { quantity: '9' })), {
      change: { variations: [{ options: { Size: 'L', Colour: 'Red' }, quantity: 9 }] },
    });
  });
  it('says what is wrong, and what buyers pay with a discount', () => {
    const result = priceStockChange(priceStockRows(mug), edit(mug, 0, { price: '', quantity: '1.5' }));
    assert.deepEqual(Object.keys(result.errors?.[0] ?? {}), ['price', 'quantity']);
    assert.equal(priceStockRows({ ...mug, productType: 'Service' })[0].quantity, null);
    assert.equal(buyersPay({ ...mug, discountCode: 10 }, '18,000'), 'Buyers pay ₦16,200, 10% off');
  });
});
