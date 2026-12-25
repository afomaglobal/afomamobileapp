import type { ListCardTone } from '../../../../components/list/ListCard';
import type { ReleasePayee, ReleasePayeeType } from '../types/payoutRelease';
import { canRelease } from './payoutRelease';

/** The list on "Release Payouts": each person's label, the filters and the search (web: lib/payoutReleaseList.js). */

export type ReleaseFilter = '' | 'ready' | 'check' | 'account' | 'blocked';
export type PayeeFilter = '' | ReleasePayeeType;

export const PAYEE_LABEL: Record<ReleasePayeeType, string> = { seller: 'Seller', affiliate: 'Affiliate', referral: 'Referral' };

export const PAYEE_FILTERS: { value: PayeeFilter; label: string }[] = [
  { value: '', label: 'Everyone' },
  { value: 'seller', label: 'Sellers' },
  { value: 'affiliate', label: 'Affiliates' },
  { value: 'referral', label: 'Referrals' },
];

/** Which filter a person is under. */
const groupOf = (person: ReleasePayee): ReleaseFilter => {
  if (!canRelease(person)) return 'blocked';
  if (person.warnings.length) return 'check';
  return person.method === 'link' ? 'account' : 'ready';
};

/** The coloured label: can this be paid, and if not, why. */
export function releaseStatus({ method, warnings, linkSentAt }: ReleasePayee): { label: string; tone: ListCardTone } {
  if (method === 'hold') return { label: 'On Hold', tone: 'neutral' };
  if (method === 'byHand') return { label: 'Pay by Hand', tone: 'neutral' };
  if (method === 'noEmail') return { label: 'No Email', tone: 'danger' };
  if (warnings.length) return { label: 'Check First', tone: 'warning' };
  if (method === 'link') {
    return linkSentAt ? { label: 'Link Sent', tone: 'neutral' } : { label: 'No Account', tone: 'warning' };
  }
  return { label: 'Ready', tone: 'success' };
}

/** The people of one payee type ('' = everyone) whose name, email or order has these words. */
export function findPeople(
  people: ReleasePayee[],
  { type = '', search = '' }: { type?: PayeeFilter; search?: string },
): ReleasePayee[] {
  const words = search.trim().toLowerCase();
  return people.filter(
    (p) =>
      (!type || p.type === type) &&
      (!words ||
        [p.name, p.email, ...p.orders.flatMap((o) => [o.orderNo, o.title])].some((text) =>
          (text ?? '').toLowerCase().includes(words),
        )),
  );
}

export const inFilter = (people: ReleasePayee[], filter: ReleaseFilter): ReleasePayee[] =>
  filter ? people.filter((p) => groupOf(p) === filter) : people;

const FILTERS: { value: ReleaseFilter; label: string; alert?: boolean; need?: string }[] = [
  { value: '', label: 'All' },
  { value: 'ready', label: 'Ready' },
  { value: 'check', label: 'Check First', alert: true, need: 'to check first' },
  { value: 'account', label: 'No Account' },
  { value: 'blocked', label: "Can't Pay Now" },
];

/** The filters, each with how many it has. */
export const releaseFilters = (people: ReleasePayee[]) =>
  FILTERS.map((option) => ({ ...option, count: inFilter(people, option.value).length }));

export const payeeInitials = ({ name }: ReleasePayee): string =>
  name
    .split(' ')
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
