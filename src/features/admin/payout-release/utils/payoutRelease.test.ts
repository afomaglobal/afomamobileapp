import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ReleasePayee } from '../types/payoutRelease';
import { canRelease, releaseAll, releaseByDefault, releaseQuestion, releaseSummary, releaseTotals, whereTo } from './payoutRelease';

const account = { type: 'bank_account' as const, providerName: 'Access Bank', ending: '6789', holderName: 'Sade Bello', currency: 'NGN' };
const person = (id: string, over: Partial<ReleasePayee> = {}): ReleasePayee => ({
  id, check: `c-${id}`, type: 'seller', name: id, amount: 1000, currency: 'NGN', method: 'transfer', account, linkSentAt: null, warnings: [], orders: [], ...over,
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
  const short = (available: number) => releaseTotals(people, all, { NGN: { available, pending: 5 } }).map((t) => [t.currency, t.owed, t.sending, t.available, t.short]);
  assert.deepEqual(short(1000), [['NGN', 2000, 1000, 1000, false], ['KES', 50, 50, null, false]]);
  assert.equal(short(999)[0][4], true);
  assert.equal(releaseTotals(people, all, null)[0].short, false);
  const [t] = releaseTotals(
    [person('a', { amount: 149662.13 }), person('b', { amount: 100000, method: 'link' }), person('c', { amount: 38907.81, warnings: ['Same phone'] })],
    new Set(['a']),
    { NGN: { available: 9929183.38, pending: 0 } },
  );
  assert.deepEqual(
    [t.sending, t.later, t.owed, t.left, t.why],
    [149662.13, 138907.81, 288569.94, 9779521.25, '1 without a payout account, 1 to check first'],
  );
  assert.equal(
    releaseQuestion(people),
    'Send NGN 1,000 + KES 50 to 2 people? 1 person has no payout account yet and will get an email with a link to set it up.',
  );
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
