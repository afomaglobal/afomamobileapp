import '../../../../testing/nativeStub';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CreatorWalletTransaction } from '../types/sellerMembership';
import { entryAmount, entryCount, entryDetail, entryTitle, findEntries, walletBalance, walletFilters } from './sellerWallet';

const entry = (_id: string, over: Partial<CreatorWalletTransaction>): CreatorWalletTransaction => ({
  _id,
  type: 'credit',
  amountCad: 5,
  amountLocal: 5000,
  currency: 'NGN',
  source: 'milestone_reward',
  createdAt: '2026-12-04T12:00:00Z',
  ...over,
});
const entries = [
  entry('a', { type: 'debit', source: 'membership_subscription', description: 'Paid with Creator Wallet credits', amountLocal: 3000.5 }),
  entry('b', { source: 'membership_subscription', description: "Refund: membership payment didn't go through" }),
  entry('c', { description: 'Seller reward: First 10 sales (₦5,000 credit)' }),
  entry('d', { source: 'admin', description: 'Creator Wallet credit' }),
];

test("says what each entry was, and never shows the wallet's old name", () => {
  assert.deepEqual(entries.map(entryTitle), ['Plan payment', 'Plan payment refund', 'Seller reward', 'Credit from AFOMA']);
  assert.deepEqual(entries.map(entryDetail), ['', '', 'First 10 sales (₦5,000 credit)', '']);
  assert.deepEqual(entries.slice(0, 2).map(entryAmount), ['−₦3,000.50', '+₦5,000']);
  assert.equal(walletBalance({ balanceCad: 0, balanceLocal: 0, currency: 'NGN', transactions: [] }), '₦0');
});

test('search, filters and counts', () => {
  assert.deepEqual(findEntries(entries, ' REFUND plan ').map((e) => e._id), ['b']);
  assert.deepEqual(walletFilters(entries).map((f) => f.count), [4, 3, 1]);
  assert.deepEqual([entryCount(1, 4), entryCount(3, 50)], ['1 entry', '3 entries from your latest 50']);
});
