import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { PayoutAccountOverview } from '../../payout/types/payoutAccount';
import { affiliateAccountSections, memberAccountSections, monthOf, sellerAccountSections } from './accountSections';

const ada = { firstName: 'Ada', lastName: 'Obi', email: 'ada@example.com', phone: '+2348031234567', countryCode: 'NG' };
const home = { streetAddress: '44 Allen Avenue', city: 'Ikeja', state: 'Lagos', country: 'Nigeria' };
const titles = (sections: Array<{ title: string }>) => sections.map(({ title }) => title);
const done = (sections: Array<{ key: string; done: boolean }>) => sections.filter((s) => s.done).map(({ key }) => key);

describe('My Account, like the website', () => {
  it('seller: the five sections, nothing done at first', () => {
    const sections = sellerAccountSections({});
    assert.deepEqual(titles(sections), ['Profile', 'Pickup address', 'Shop details', 'Payouts', 'Shop policies']);
    assert.deepEqual(done(sections), []);
  });

  it('seller: shows what is filled in, and only the end of the account number', () => {
    const sections = sellerAccountSections({
      ...ada,
      ...home,
      storeTitle: 'Ada Crafts',
      storeDesc: 'x'.repeat(100),
      storeLogo: 'logo.png',
      instagram: 'https://instagram.com/ada',
      paymentInfo: [{ bankName: 'GTBank', accountNumber: '0123456789', accountHolderName: 'Ada Obi' }],
      storePolicy: {
        cancellationPolicy: true,
        cancellationPolicyTime: 48,
        returnPolicy: true,
        returnPolicyDetails: '7-Day Returns – Return within 7 days. Buyer covers shipping.',
        faqList: [{ question: 'Q', answer: 'A' }],
      },
    });
    assert.deepEqual(done(sections), ['profile', 'address', 'shop', 'payout', 'policies']);
    const lines = Object.fromEntries(sections.map((s) => [s.key, s.lines]));
    assert.deepEqual(lines.address, ['44 Allen Avenue', 'Ikeja, Lagos', 'Nigeria']);
    assert.deepEqual(lines.shop, ['Ada Crafts', `${'x'.repeat(90)}…`, 'Has logo · 1 social link']);
    assert.deepEqual(lines.payout, ['GTBank', '•••• 6789', 'Ada Obi']);
    assert.deepEqual(lines.policies, ['Cancel within 48 hours', '7-Day Returns', '1 FAQ']);
  });

  it('affiliate: payouts are done with a working account, or where AFOMA pays by hand', () => {
    const payout = (more: Partial<PayoutAccountOverview>) =>
      ({ currency: 'NGN', automatic: true, countries: [], account: null, suggestion: null, toCollect: [], ...more }) as PayoutAccountOverview;
    const account = { type: 'bank_account' as const, providerName: 'GTBank', ending: '6789', currency: 'NGN' };
    const payoutDone = (value: PayoutAccountOverview | null) => affiliateAccountSections(ada, value)[2].done;
    assert.deepEqual(titles(affiliateAccountSections(ada, null)), ['Profile', 'Address', 'Payouts']);
    assert.equal(payoutDone(null), false);
    assert.equal(payoutDone(payout({})), false);
    assert.equal(payoutDone(payout({ automatic: false })), true);
    assert.equal(payoutDone(payout({ account })), true);
    assert.equal(payoutDone(payout({ account: { ...account, failed: true } })), false);
  });

  it('buyer and admin: details and address', () => {
    const empty = memberAccountSections(ada);
    assert.deepEqual(titles(empty), ['Personal details', 'Address']);
    assert.deepEqual(done(empty), ['profile']);
    assert.deepEqual(empty[1].lines, ['No address saved. Checkout will ask for one.']);
    assert.deepEqual(memberAccountSections({ ...ada, ...home, ZipCode: '100001' })[1].lines, [
      '44 Allen Avenue',
      'Ikeja, Lagos',
      'Nigeria 100001',
    ]);
  });

  it('months', () => {
    assert.equal(monthOf('2026-12-15T00:00:00.000Z'), 'Dec 2026');
    assert.equal(monthOf('nonsense'), '');
  });
});
