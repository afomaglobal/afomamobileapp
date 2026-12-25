import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ReleasePayee } from '../types/payoutRelease';
import { canRelease, releaseAll, releaseByDefault, releaseLabel, releaseOverview, releaseQuestion, releaseSummary, releaseTotals, whereTo } from './payoutRelease';

const account = { type: 'bank_account' as const, providerName: 'Access Bank', ending: '6789', holderName: 'Sade Bello', currency: 'NGN' };
const person = (id: string, over: Partial<ReleasePayee> = {}): ReleasePayee => ({
  id, check: `c-${id}`, type: 'seller', name: id, email: null, amount: 1000, currency: 'NGN', method: 'transfer', account, linkSentAt: null, warnings: [], orders: [], ...over,
});

test('only people who can simply be paid are selected from the start', () => {
  const people = [
    person('a'),
    person('b', { method: 'link', account: null }),
    person('c', { warnings: ['Same phone'] }),
    person('d', { method: 'link', account: null, linkSentAt: '2026-12-20T10:00:00Z' }),
    person('e', { method: 'hold', account: { ...account, holdUntil: '2026-12-30T10:00:00Z' } }),
    person('f', { method: 'byHand', account: null, currency: 'CAD' }),
    person('g', { method: 'noEmail' }),
  ];
  assert.deepEqual(people.filter(releaseByDefault).map((p) => p.id), ['a', 'b']);
  assert.deepEqual(people.filter(canRelease).map((p) => p.id), ['a', 'b', 'c', 'd']);
  const texts = [/Access Bank, ending 6789 \(Sade Bello\)/, /email a link/, /Access Bank/, /not used yet/, /On hold until/, /Pay by hand/, /No email address/];
  people.forEach((p, i) => assert.match(whereTo(p), texts[i]));
});

test('totals are per currency, and links do not take from the balance', () => {
  const people = [person('a'), person('b', { method: 'link' }), person('c', { currency: 'KES', amount: 50 })];
  const all = new Set(['a', 'b', 'c']);
  assert.deepEqual(releaseTotals(people, all, { NGN: { available: 999.5, pending: 5 } }), [
    { currency: 'NGN', sending: 1000, available: 999.5, short: 0.5 },
    { currency: 'KES', sending: 50, available: null, short: 0 },
  ]);
  assert.equal(releaseTotals(people, all, { NGN: { available: 1000, pending: 0 } })[0].short, 0);
  assert.equal(
    releaseQuestion(people),
    'Send NGN 1,000 + KES 50 to 2 people? 1 person has no payout account yet and will get an email with a link to set it up.',
  );
});

test('the button has the same numbers as the box', () => {
  const [a, b] = [person('a'), person('b', { method: 'link' })];
  assert.deepEqual([[a, a, b], [a], [b], []].map(releaseLabel), ['Pay 2 and Email 1', 'Pay 1 Person', 'Email 1 Person', 'Pay 0 People']);
});

test('the box says in words who is paid, how much, and who is not', () => {
  const people = [person('a', { amount: 9000 }), person('b', { method: 'link' }), person('c'), person('d', { method: 'hold' })];
  const picked = new Set(['a', 'b']);
  const enough = releaseOverview(people, picked, { NGN: { available: 10000, pending: 0 } });
  assert.deepEqual(enough, {
    title: "You're paying 1 person",
    sums: ['NGN 9,000'],
    money: [{ currency: 'NGN', ok: true, text: 'Enough money in Korapay. You have NGN 10,000.' }],
    notes: [
      '1 person will get an email to add a payout account. No money is sent to them yet.',
      '2 people in the list are not ticked, so not paid now.',
    ],
  });
  const text = (balances: Parameters<typeof releaseOverview>[2]) => releaseOverview(people, picked, balances).money[0];
  assert.match(text({ NGN: { available: 5000, pending: 0 } }).text, /^Not enough money in Korapay\. Add NGN 4,000/);
  assert.match(text(null).text, /couldn't see how much NGN/);
  assert.equal(text(null).ok, false);
  assert.deepEqual(releaseOverview(people, new Set(), null), {
    title: 'Nobody is paid yet', sums: [], money: [], notes: ['4 people in the list are not ticked, so not paid now.'],
  });
});

test('one after the other; a problem with one does not stop the rest', async () => {
  const log: string[] = [];
  const results = await releaseAll(
    [person('a'), person('b'), person('c', { method: 'link' })],
    async ({ id, method }) => {
      log.push(`start ${id}`);
      await new Promise((done) => setTimeout(done, 5));
      log.push(`end ${id}`);
      if (id === 'b') throw new Error('Changed');
      return { method: method === 'link' ? 'link' : 'transfer' };
    },
    { errorText: (e) => (e as Error).message, onResult: () => {}, stopped: () => false },
  );
  assert.deepEqual(log, ['start a', 'end a', 'start b', 'end b', 'start c', 'end c']);
  assert.equal(releaseSummary(results), '1 payout sent, 1 link emailed, 1 not sent');
  assert.equal(results[1].text, 'Changed');
});

test('stopped: the one under way is finished, the others are not started', async () => {
  let stop = false;
  const results = await releaseAll(
    [person('a'), person('b')],
    async () => {
      stop = true;
      return { method: 'transfer' };
    },
    { errorText: String, onResult: () => {}, stopped: () => stop },
  );
  assert.deepEqual(results.map((r) => r.person.id), ['a']);
});
