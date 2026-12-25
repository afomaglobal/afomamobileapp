import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { SellerCommissionRecord } from '../types/sellerEarning';
import { getSellerEarningOrderValue } from './sellerEarningsDisplay';
import {
  earningActions,
  earningCustomer,
  earningFilters,
  earningNotes,
  earningPayout,
  earningShare,
  earningSource,
  earningStatus,
  earningTitle,
  earningType,
} from './sellerEarningsList';

const line = (productName: string, orderQuantiy: number, price: number) => ({
  orderQuantiy,
  basePrice: price,
  productData: { productName, sku: productName.toUpperCase(), currency: 'cad', price, seller: { _id: 's1' } },
});
const sale = (over: Partial<SellerCommissionRecord> = {}): SellerCommissionRecord => ({
  _id: 'c1',
  seller: { _id: 's1' },
  orderId: { _id: 'o1', orderNumber: 'AM261224-0001', userInfo: { firstName: 'Ada', lastName: 'Obi' }, cart: [line('Mug', 2, 10), line('Bowl', 1, 6)] },
  payoutAmount: 22,
  payoutAmountDisplay: 22000,
  displayCurrency: 'NGN',
  payoutStatus: 'Pending',
  createdAt: '2026-12-03T12:00:00Z',
  ...over,
});
const reward = sale({ orderId: undefined, rewardMilestone: 'reward_gmv_100k', rewardDescription: 'Seller reward: 100,000' });
const referral = sale({ seller: undefined, payoutAmount: undefined, payoutAmountDisplay: undefined, referralAmount: 1, referralAmountDisplay: 900 });

describe('seller earnings list', () => {
  it('filters carry the counts of the server', () => {
    assert.deepEqual(
      earningFilters({ all: 5, pending: 2, inprocess: 1, paid: 1, cancelled: 1 }).map((f) => [f.label, f.count]),
      [['All', 5], ['Pending', 2], ['In Process', 1], ['Paid', 1], ['Cancelled', 1]],
    );
    assert.equal(earningStatus(sale({ payoutStatus: 'Canceled' })).label, 'Cancelled');
  });

  it('a sale: all its items, what the seller gets, the order and its value', () => {
    const row = sale({ affiliateFee: 0.3, affiliateFeeDisplay: 300, leftAmount: 6, leftAmountDisplay: 6000 });
    assert.deepEqual(
      [earningTitle(row), earningPayout(row), earningShare(row), earningSource(row), earningCustomer(row), getSellerEarningOrderValue(row)],
      ['Mug, Bowl', '₦22,000', 'Affiliate share: ₦300', 'AM261224-0001 · Dec 3, 2026', 'Ada Obi', 'CAD 26.00'],
    );
    assert.deepEqual(earningNotes(row), ['₦6,000 still to come']);
  });

  it('without a rate the amount is in CAD; nothing to send is a dash', () => {
    assert.equal(earningPayout(sale({ payoutAmountDisplay: null })), 'CAD 22.00');
    const venue = sale({ payoutAmount: 0, payoutAmountDisplay: 0, payAtVenue: true });
    assert.deepEqual([earningPayout(venue), earningNotes(venue)], ['—', ['The customer paid you directly']]);
  });

  it('only their own orders can be opened', () => {
    const labels = (row: SellerCommissionRecord) => earningActions(row).map((action) => action.label);
    assert.deepEqual([earningType(sale()), labels(sale())], ['Sale', ['View Details', 'View Order']]);
    assert.deepEqual([earningType(reward), labels(reward), earningTitle(reward)], ['Reward', ['View Details'], 'Seller reward: 100,000']);
    assert.deepEqual([earningType(referral), labels(referral), earningPayout(referral)], ['Referral', ['View Details'], '₦900']);
    assert.equal(earningTitle(sale({ orderId: undefined })), 'Deleted order');
  });
});
