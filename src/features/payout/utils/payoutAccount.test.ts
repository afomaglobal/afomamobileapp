import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { PayoutAccount, PayoutPlan } from '../types/payoutAccount';
import { accountLine, collectTotal, findSavedBank, payoutAccountText, payoutPlanText, payoutSavedText, sellerPayoutText } from './payoutAccount';

const account: PayoutAccount = {
  type: 'bank_account',
  providerName: 'United Bank for Africa',
  ending: '6789',
  holderName: 'Ada Obi',
  currency: 'NGN',
};
const plan: PayoutPlan = { name: 'Ada', amount: 1500.5, currency: 'NGN', method: 'transfer', account };

test('money waiting is added up per currency', () => {
  assert.equal(collectTotal([]), '');
  assert.equal(
    collectTotal([
      { amount: 63000, currency: 'NGN' },
      { amount: 5000, currency: 'NGN' },
      { amount: 500, currency: 'KES' },
    ]),
    'NGN 68,000 + KES 500',
  );
});

test('the card explains each state of the account', () => {
  assert.match(payoutAccountText({ account: null, automatic: true }), /without any forms/);
  assert.match(payoutAccountText({ account: null, automatic: false }), /by hand/);
  assert.match(payoutAccountText({ account, automatic: true }), /go to this account/);
  assert.match(payoutAccountText({ account: { ...account, failed: true }, automatic: true }), /didn't arrive/);
  assert.match(
    payoutAccountText({ account: { ...account, holdUntil: '2026-12-25T10:00:00Z' }, automatic: true }),
    /start again on December 25/,
  );
});

test('an admin is told how a seller is paid', () => {
  assert.match(sellerPayoutText(null), /Only the seller can add it/);
  assert.match(sellerPayoutText(account), /Only the seller can change it/);
  assert.match(sellerPayoutText({ ...account, failed: true }), /transfer to this account failed/);
  assert.match(sellerPayoutText({ ...account, holdUntil: '2026-12-25T10:00:00Z' }), /start again on December 25/);
});

test('after saving, a change on hold says payouts pause for 48 hours', () => {
  assert.equal(payoutSavedText(account), 'Your payouts go to this account.');
  assert.equal(payoutSavedText(null), 'Your payouts go to this account.');
  assert.match(
    payoutSavedText({ ...account, holdUntil: '2026-12-25T10:00:00Z' }),
    /payouts pause for 48 hours: they start again on December 25/,
  );
});

test('the admin sees amount, person and account before money is sent', () => {
  const text = payoutPlanText(plan, 'order AM1');
  assert.equal(text.confirmLabel, 'Send NGN 1,500.50');
  assert.match(text.description, /Ada for order AM1\? It goes to United Bank for Africa, ending 6789 \(Ada Obi\)/);
  assert.match(payoutPlanText({ ...plan, account: { ...account, failed: true } }, 'x').description, /transfer to this account failed/);
});

test('without an account a link is sent, and a payout on hold offers nothing to confirm', () => {
  assert.equal(payoutPlanText({ ...plan, method: 'link', account: undefined }, 'x').confirmLabel, 'Send Payout Link');
  const hold = payoutPlanText({ ...plan, method: 'hold', message: 'Account changed lately.' }, 'x');
  assert.equal(hold.confirmLabel, undefined);
  assert.match(hold.description, /changed lately/);
});

test('the bank from the profile is found only when one fits', () => {
  const banks = [
    { code: '033', name: 'United Bank for Africa' },
    { code: '058', name: 'Guaranty Trust Bank' },
    { code: '1', name: 'Sun Bank' },
    { code: '2', name: 'Sun Bank Ltd' },
  ];
  assert.equal(findSavedBank(banks, 'UBA')?.code, '033');
  assert.equal(findSavedBank(banks, 'GTBank')?.code, '058');
  assert.equal(findSavedBank(banks, 'Sun Bank'), null);
  assert.equal(findSavedBank(banks, ''), null);
  assert.equal(accountLine(account), 'United Bank for Africa, ending 6789');
});
