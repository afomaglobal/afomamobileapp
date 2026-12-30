import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mapAdminCommissionRecordsToDisplayRows } from '../commission/utils/adminCommissionDisplayMapper';
import { calculateOrderGrandTotal } from '../../orders/utils/orderPricing';
import {
  adminOrderCadTotals,
  adminOrderLineCad,
  adminOrderSellerItemsText,
  adminOrderSplit,
  moneyFigures,
  sumCommissionLocal,
} from './adminMoney';
import { commission, commissionCases, orderCases, splitCases } from './adminMoney.fixtures';

const cents = (n: number) => Math.round(n * 100);

describe('admin order money', () => {
  for (const c of orderCases) {
    it(c.name, () => {
      const lines = (c.order.cart as Parameters<typeof adminOrderLineCad>[0][]).map((l) =>
        adminOrderLineCad(l, c.order),
      );
      const totals = adminOrderCadTotals(c.order);
      assert.deepEqual(lines.map((l) => [l.unit, l.total]), c.lines);
      assert.equal(totals.items, c.items);
      assert.equal(totals.shipping, c.shipping ?? 0);
      assert.equal(totals.fees, c.fees ?? 0);
      assert.equal(adminOrderSellerItemsText(c.order), c.sellerItems);
      // What the admin adds up by hand: products = items total, and the rows = the total.
      assert.equal(lines.reduce((s, l) => s + cents(l.total), 0), cents(totals.items));
      assert.equal(
        cents(totals.items) + cents(totals.shipping) + cents(totals.fees),
        cents(totals.total),
      );
    });
  }
});

describe('admin order payment split by shop', () => {
  for (const c of splitCases) {
    it(c.name, () => {
      const split = adminOrderSplit(c.order);
      assert.deepEqual(split && split.shops.map((s) => [s.name, s.items, s.shipping, s.total, s.listed]), c.shops);
      if (!split) return;
      assert.equal(split.fee, c.fee);
      assert.equal(split.shops.reduce((sum, s) => sum + cents(s.total), cents(split.fee)), cents(calculateOrderGrandTotal(c.order)));
    });
  }

  it('writes cents on every amount or on none', () => {
    assert.deepEqual([49, 17.5].map(moneyFigures([49, 17.5])), ['49.00', '17.50']);
    assert.deepEqual([50500, 0].map(moneyFigures([50500, 0])), ['50,500', '0']);
  });
});

describe("admin commission in the seller's currency", () => {
  for (const c of commissionCases) {
    it(c.name, () => {
      const { sale: _sale, ...expected } = c.expected ?? { sale: null };
      assert.deepEqual(sumCommissionLocal(c.records), c.expected ? expected : null);
    });
  }

  it('is pending until every item of the seller is paid', () => {
    const seller = { _id: 's-ng' };
    const orderId = { _id: 'o1', rateCadToOrder: 1000, cart: [{ productData: { seller } }] };
    const status = (...statuses: string[]) =>
      mapAdminCommissionRecordsToDisplayRows(
        statuses.map((payoutStatus, i) => commission({ _id: `c${i}`, seller, orderId, payoutStatus })),
      )[0].payoutStatus;
    assert.equal(status('Paid', 'Pending'), 'Pending');
    assert.equal(status('Paid', 'InProcess'), 'InProcess');
    assert.equal(status('Paid', 'Paid'), 'Paid');
  });

  it('is added to the seller row only, next to the CAD amounts', () => {
    const seller = { _id: 's-ng', firstName: 'Ada' };
    const orderId = { _id: 'o1', rateCadToOrder: 1000, cart: [{ productData: { seller } }] };
    const rows = mapAdminCommissionRecordsToDisplayRows([
      commission({ _id: 'c1', seller, orderId }),
      commission({ _id: 'c2', seller, orderId }),
      { _id: 'c3', userId: { _id: 'u1' }, affiliateAmount: 1, commissionAmount: 2.5, orderId },
    ]);
    assert.deepEqual(
      rows.map((r) => [r.type, r.payoutAmount, r.commissionAmount, r.local]),
      [
        ['seller', 63, 7, { currency: 'NGN', payout: 63000, commission: 7000 }],
        ['affiliate', undefined, 2.5, undefined],
      ],
    );
  });
});
