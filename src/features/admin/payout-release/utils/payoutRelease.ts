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
  owed: number;
  /** What the selected transfers take from Korapay's balance now. */
  sending: number;
  /** Null when Korapay didn't say. */
  available: number | null;
  pending: number | null;
  short: boolean;
}

export function releaseTotals(
  people: ReleasePayee[],
  picked: ReadonlySet<string>,
  balances?: KorapayBalances | null,
): ReleaseTotal[] {
  const totals = new Map<string, { owed: number; sending: number }>();
  for (const { id, currency, amount, method } of people) {
    const total = totals.get(currency) ?? { owed: 0, sending: 0 };
    total.owed += Number(amount) || 0;
    if (method === 'transfer' && picked.has(id)) {
      total.sending += Number(amount) || 0;
    }
    totals.set(currency, total);
  }
  return [...totals].map(([currency, total]) => {
    const balance = balances?.[currency];
    const available = balance ? balance.available : null;
    return {
      currency,
      ...total,
      available,
      pending: balance ? balance.pending : null,
      short: available !== null && total.sending > available,
    };
  });
}

const countPeople = (n: number): string => `${n} ${n === 1 ? 'person' : 'people'}`;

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
