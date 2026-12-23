import '../../../../testing/nativeStub';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatSellerAffiliateShare } from '../../../seller/earnings/utils/sellerEarningsDisplay';
import { getReferralEarningHold, getReferralEarningLabel, getReferralEarningName } from './referralEarningsListDisplay';
import { referralSummaryFromTotals } from './referralEarningsSummary';

const totals = {
  pending: { orders: 1, amount: 2.99, amountDisplay: 2849.86 },
  paid: { orders: 9, amount: 4.5, amountDisplay: 4289.13 },
};

describe('referralSummaryFromTotals', () => {
  it("shows the server's totals in the earner's own currency, counting orders", () => {
    assert.deepEqual(referralSummaryFromTotals({ totals, currency: 'NGN' }), {
      pendingAmount: 2849.86, paidAmount: 4289.13, pendingCount: 1, paidCount: 9, currency: 'NGN',
    });
  });

  it('falls back to CAD without a rate', () => {
    const noRate = { ...totals, pending: { ...totals.pending, amountDisplay: null } };
    const summary = referralSummaryFromTotals({ totals: noRate, currency: 'NGN' });
    assert.deepEqual([summary?.pendingAmount, summary?.paidAmount, summary?.currency], [2.99, 4.5, 'CAD']);
  });

  it('is null from an older server, so the records are added up instead', () => {
    assert.equal(referralSummaryFromTotals({ commissions: [] }), null);
  });
});

describe('what an earning is for', () => {
  it('an order shows its number and buyer', () => {
    const row = { orderId: { _id: 'o1', orderNumber: 'AM261223-0001', userInfo: { firstName: 'Ada', lastName: 'Obi' } } };
    assert.deepEqual([getReferralEarningLabel(row), getReferralEarningName(row)], ['ORDER #AM261223-0001', 'Ada Obi']);
  });

  it('a subscription fee shows the shop, not an empty order', () => {
    const row = { description: 'Subscription: Ada Crafts' };
    assert.deepEqual([getReferralEarningLabel(row), getReferralEarningName(row)], ['SUBSCRIPTION', 'Ada Crafts']);
  });
});

describe('a share of a subscription that waits', () => {
  it('says from when it is paid out, and nothing once it can be paid', () => {
    assert.match(String(getReferralEarningHold({ payableFrom: '2027-01-22T10:00:00Z' })), /^Paid out from .*22.*2027/);
    assert.equal(getReferralEarningHold({}), null);
  });
});

describe("the affiliate's share on a seller's earning", () => {
  it('is in their own currency, else in CAD, and absent without an affiliate', () => {
    assert.match(String(formatSellerAffiliateShare({ affiliateFee: 0.36, affiliateFeeDisplay: 360, displayCurrency: 'NGN' })), /360/);
    assert.match(String(formatSellerAffiliateShare({ affiliateFee: 0.36, affiliateFeeDisplay: null, displayCurrency: 'NGN' })), /CAD.*0\.36/);
    assert.equal(formatSellerAffiliateShare({ payoutAmount: 5 }), null);
  });
});
