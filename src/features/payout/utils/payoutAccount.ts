import { formatCodeMoney } from '../../../utils/currencyFormat';
import type { PayoutAccount, PayoutAccountOverview, PayoutPlan, PayoutProvider } from '../types/payoutAccount';

/** Same wording and rules as the web (lib/payoutAccount.js and components/payout there). */

/** "United Bank for Africa, ending 6789" */
export const accountLine = (account: Pick<PayoutAccount, 'providerName' | 'ending'>): string =>
  `${account.providerName}, ending ${account.ending}`;

/** Added up per currency: "NGN 68,000 + KES 500". Empty when nothing is waiting. */
export function collectTotal(toCollect: PayoutAccountOverview['toCollect'] = []): string {
  const totals = new Map<string, number>();
  for (const { amount, currency } of toCollect) {
    totals.set(currency, (totals.get(currency) ?? 0) + Number(amount || 0));
  }
  return [...totals].map(([currency, amount]) => formatCodeMoney(amount, currency)).join(' + ');
}

export const dayAndTime = (date: string): string =>
  new Date(date).toLocaleString('en-US', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export function payoutAccountText({ account, automatic }: Pick<PayoutAccountOverview, 'account' | 'automatic'>): string {
  if (account?.holdUntil) {
    return `You changed this account lately. Payouts start again on ${dayAndTime(account.holdUntil)}.`;
  }
  if (account?.failed) {
    return "Your last payout didn't arrive. Please check this account, and change it if something is wrong.";
  }
  if (account) {
    return 'Your payouts go to this account.';
  }
  return automatic
    ? 'Once you set it up, payouts arrive without any forms or links.'
    : 'Automatic payouts are not available in your country yet, so AFOMA pays you by hand. If you have a bank or mobile money account in one of our payout countries, you can add it here.';
}

/** What an admin is told about a seller's payout account. */
export function sellerPayoutText(account: PayoutAccount | null): string {
  if (!account) {
    return 'Only the seller can add it. They sign in, open their account, then Payouts, choose their bank and enter the number. If you pay them before that, we email them a link to set it up.';
  }
  if (account.holdUntil) {
    return `The seller changed this account lately. Payouts start again on ${dayAndTime(account.holdUntil)}.`;
  }
  if (account.failed) {
    return 'The last transfer to this account failed. Ask the seller to check it in their account, under Payouts.';
  }
  return 'Payouts go to this account. Only the seller can change it.';
}

/** Said after saving. The server holds payouts for 48 hours after a change (HOLD_MS in its utils/payoutAccount.js). */
export function payoutSavedText(account?: Pick<PayoutAccount, 'holdUntil'> | null): string {
  return account?.holdUntil
    ? `Your payouts go to this account. After a change, payouts pause for 48 hours: they start again on ${dayAndTime(account.holdUntil)}.`
    : 'Your payouts go to this account.';
}

/** What the admin is asked before paying, from the server's preview. */
export function payoutPlanText(
  plan: PayoutPlan,
  what: string,
): { title: string; description: string; confirmLabel?: string; done?: string } {
  const money = formatCodeMoney(plan.amount, plan.currency);
  if (plan.method === 'hold' || (plan.method === 'transfer' && !plan.account)) {
    return { title: 'Payout On Hold', description: `${plan.name}: ${plan.message ?? 'This payout is on hold.'}` };
  }
  if (plan.method === 'link' || !plan.account) {
    return {
      title: 'Send Payout Link',
      description: `${plan.name} has no payout account yet. We'll email a link to set it up and collect ${money} for ${what}.`,
      confirmLabel: 'Send Payout Link',
      done: `Payout link sent to ${plan.name}.`,
    };
  }
  const holder = plan.account.holderName ? ` (${plan.account.holderName})` : '';
  const warning = plan.account.failed
    ? " The last transfer to this account failed, and it hasn't been changed since."
    : '';
  return {
    title: 'Send Payout',
    description: `Send ${money} to ${plan.name} for ${what}? It goes to ${accountLine(plan.account)}${holder}.${warning}`,
    confirmLabel: `Send ${money}`,
    done: `${money} is on its way to ${plan.name}.`,
  };
}

/** Names of the same bank, as sellers and Korapay's list write them. */
const SAME_BANK = [
  ['gt', 'gtb', 'guaranty trust'],
  ['uba', 'united for africa'],
  ['fcmb', 'first city monument'],
  ['first', 'first of', 'fbn'],
  ['stanbic', 'stanbic ibtc'],
];

const plain = (name?: string): string =>
  String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/bank\b/g, ' ')
    .replace(/\b(micro ?finance|nigeria|plc|ltd|limited|the)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** The seller's saved bank in Korapay's list, only when exactly one fits. */
export function findSavedBank(banks: PayoutProvider[], bankName?: string): PayoutProvider | null {
  const wanted = plain(bankName);
  if (!wanted) {
    return null;
  }
  const only = (fits: (name: string) => boolean) => {
    const found = banks.filter((bank) => fits(plain(bank.name)));
    return found.length === 1 ? found[0] : null;
  };
  const names = SAME_BANK.find((same) => same.includes(wanted));
  return only((name) => name === wanted) ?? (names ? only((name) => names.includes(name)) : null);
}
