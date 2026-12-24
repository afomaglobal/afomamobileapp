import { formatCodeMoney } from '../../../../utils/currencyFormat';
import { accountLine, dayAndTime } from '../../../payout/utils/payoutAccount';
import type { KorapayBalances, ReleasePayee, ReleaseResult } from '../types/payoutRelease';

/** Same wording and rules as the web (lib/payoutRelease.js there). */

/** Can it be selected? The others wait, or are paid by hand. */
export const canRelease = ({ method }: ReleasePayee): boolean => method === 'transfer' || method === 'link';

/** Selected from the start: nothing to look at first, and no link that still works. */
export const releaseByDefault = (person: ReleasePayee): boolean =>
  canRelease(person) && !person.warnings.length && !person.linkSentAt;

/** Where the money goes, in words. */
export function whereTo({ method, account, currency, linkSentAt }: ReleasePayee): string {
  if (method === 'transfer' && account) {
    return `${accountLine(account)}${account.holderName ? ` (${account.holderName})` : ''}`;
  }
  if (method === 'hold') {
    return `On hold${account?.holdUntil ? ` until ${dayAndTime(account.holdUntil)}` : ''}: the account was changed lately`;
  }
  if (method === 'byHand') {
    return `Pay by hand: Korapay doesn't pay out in ${currency}`;
  }
  if (method === 'noEmail') {
    return "No email address, so they can't be paid here";
  }
  return linkSentAt ? `Link sent ${dayAndTime(linkSentAt)}, not used yet` : "No payout account yet: we'll email a link";
}

export interface ReleaseTotal {
  currency: string;
  /** What the selected transfers take from Korapay's balance now. */
  sending: number;
  /** Null when Korapay didn't say. */
  available: number | null;
  /** How much is missing, or 0. */
  short: number;
}

const cents = (n: number): number => Math.round(n * 100) / 100;

/** What the selected transfers take from Korapay, per currency. */
export function releaseTotals(
  people: ReleasePayee[],
  picked: ReadonlySet<string>,
  balances?: KorapayBalances | null,
): ReleaseTotal[] {
  const totals = new Map<string, number>();
  for (const { id, currency, amount, method } of people) {
    if (method === 'transfer' && picked.has(id)) {
      totals.set(currency, cents((totals.get(currency) ?? 0) + (Number(amount) || 0)));
    }
  }
  return [...totals].map(([currency, sending]) => {
    const available = balances?.[currency]?.available ?? null;
    return { currency, sending, available, short: available === null ? 0 : Math.max(0, cents(sending - available)) };
  });
}

const countPeople = (n: number): string => `${n} ${n === 1 ? 'person' : 'people'}`;

export interface ReleaseOverview {
  title: string;
  sums: string[];
  money: { currency: string; ok: boolean; text: string }[];
  notes: string[];
}

function moneyText({ currency, available, short }: ReleaseTotal): string {
  if (available === null) {
    return `We couldn't see how much ${currency} is in Korapay. Without enough money, Korapay refuses the payout.`;
  }
  return short
    ? `Not enough money in Korapay. Add ${formatCodeMoney(short, currency)} and a little for fees, or untick some people.`
    : `Enough money in Korapay. You have ${formatCodeMoney(available, currency)}.`;
}

/** The box above the list, in words: who is paid, how much, is there enough money, and who isn't paid. */
export function releaseOverview(
  people: ReleasePayee[],
  picked: ReadonlySet<string>,
  balances?: KorapayBalances | null,
): ReleaseOverview {
  const chosen = people.filter((p) => picked.has(p.id));
  const paid = chosen.filter((p) => p.method === 'transfer').length;
  const links = chosen.length - paid;
  const others = people.length - chosen.length;
  const totals = releaseTotals(people, picked, balances);
  return {
    title: paid ? `You're paying ${countPeople(paid)}` : 'Nobody is paid yet',
    sums: totals.map((t) => formatCodeMoney(t.sending, t.currency)),
    money: totals.map((t) => ({ currency: t.currency, ok: t.available !== null && !t.short, text: moneyText(t) })),
    notes: [
      links ? `${countPeople(links)} will get an email to add a payout account. No money is sent to them yet.` : '',
      others ? `${countPeople(others)} in the list ${others === 1 ? 'is' : 'are'} not ticked, so not paid now.` : '',
    ].filter(Boolean),
  };
}

/** The button: "Pay 2 People", "Email 1 Person" or "Pay 2 and Email 1", the same numbers as in the box. */
export function releaseLabel(chosen: ReleasePayee[]): string {
  const pay = chosen.filter((p) => p.method === 'transfer').length;
  const email = chosen.length - pay;
  if (pay && email) {
    return `Pay ${pay} and Email ${email}`;
  }
  const count = pay || email;
  return `${email ? 'Email' : 'Pay'} ${count} ${count === 1 ? 'Person' : 'People'}`;
}

/** What the admin is asked before anything is sent. */
export function releaseQuestion(chosen: ReleasePayee[]): string {
  const transfers = chosen.filter((p) => p.method === 'transfer');
  const links = chosen.length - transfers.length;
  const sums = releaseTotals(transfers, new Set(transfers.map((p) => p.id))).map((t) => formatCodeMoney(t.sending, t.currency));
  return [
    transfers.length ? `Send ${sums.join(' + ')} to ${countPeople(transfers.length)}?` : '',
    links
      ? `${countPeople(links)} ${links === 1 ? 'has' : 'have'} no payout account yet and will get an email with a link to set it up.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** "3 payouts sent, 1 link emailed, 1 not sent" */
export function releaseSummary(results: Pick<ReleaseResult, 'ok' | 'link'>[]): string {
  const sent = results.filter((r) => r.ok && !r.link).length;
  const links = results.filter((r) => r.ok && r.link).length;
  const failed = results.filter((r) => !r.ok).length;
  return [
    sent ? `${sent} ${sent === 1 ? 'payout' : 'payouts'} sent` : '',
    links ? `${links} ${links === 1 ? 'link' : 'links'} emailed` : '',
    failed ? `${failed} not sent` : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** Pay them one after the other. A problem with one doesn't stop the rest; `stopped` ends it early. */
export async function releaseAll(
  chosen: ReleasePayee[],
  pay: (person: ReleasePayee) => Promise<{ method: 'transfer' | 'link'; message?: string }>,
  { errorText, onResult, stopped }: { errorText: (error: unknown) => string; onResult: (results: ReleaseResult[]) => void; stopped: () => boolean },
): Promise<ReleaseResult[]> {
  const results: ReleaseResult[] = [];
  for (const person of chosen) {
    if (stopped()) {
      break;
    }
    try {
      const { method, message } = await pay(person);
      results.push({ person, ok: true, link: method === 'link', text: message ?? '' });
    } catch (error) {
      results.push({ person, ok: false, text: errorText(error) });
    }
    onResult([...results]);
  }
  return results;
}
