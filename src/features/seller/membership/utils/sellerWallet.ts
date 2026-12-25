import { formatLocalMoney } from '../../../../utils/currencyFormat';
import type { CreatorWalletSummary, CreatorWalletTransaction } from '../types/sellerMembership';

/**
 * The seller's wallet: credit AFOMA gives them, used up by listing fees and plan payments. Words, filters
 * and search, the same as the website (lib/sellerWallet.js).
 */
export type WalletFilter = '' | 'added' | 'used';

/** The server sends only this many, the newest first. */
export const WALLET_LIMIT = 50;

const TITLES: Record<string, string> = {
  milestone_5: 'Seller reward',
  milestone_10: 'Seller reward',
  milestone_reward: 'Seller reward',
  listing_renewal: 'Listing fee',
  subscription_offset: 'Plan payment',
  membership_subscription: 'Plan payment',
  category_banner: 'Category banner',
};

const isAdded = (entry: CreatorWalletTransaction) => entry.type === 'credit';

/** What it was for. Credit back from a plan payment is a refund. */
export function entryTitle(entry: CreatorWalletTransaction): string {
  if (isAdded(entry) && entry.source === 'membership_subscription') return 'Plan payment refund';
  return TITLES[entry.source] || (isAdded(entry) ? 'Credit from AFOMA' : 'Credit used');
}

/** Which reward it was, or AFOMA's note. Empty when the title says it all. */
export function entryDetail(entry: CreatorWalletTransaction): string {
  const text = (entry.description || '').trim();
  if (entry.source === 'milestone_reward') return text.replace(/^Seller reward:\s*/, '');
  return !TITLES[entry.source] && !text.startsWith('Creator Wallet') ? text : '';
}

export const entryAmount = (entry: CreatorWalletTransaction): string =>
  `${isAdded(entry) ? '+' : '−'}${formatLocalMoney(entry.amountLocal ?? entry.amountCad, entry.currency)}`;

export const entryDay = (entry: CreatorWalletTransaction): string =>
  new Date(entry.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

export const walletBalance = (wallet: CreatorWalletSummary | null): string =>
  formatLocalMoney(wallet?.balanceLocal ?? wallet?.balanceCad, wallet?.currency);

/** The entries whose words have all of these. */
export function findEntries(entries: CreatorWalletTransaction[], search = ''): CreatorWalletTransaction[] {
  const words = search.trim().toLowerCase().split(/\s+/);
  return entries.filter((entry) => {
    const text = `${entryTitle(entry)} ${entryDetail(entry)}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export const inWalletFilter = (entries: CreatorWalletTransaction[], filter: WalletFilter): CreatorWalletTransaction[] =>
  filter ? entries.filter((entry) => isAdded(entry) === (filter === 'added')) : entries;

const FILTERS: Array<{ value: WalletFilter; label: string }> = [
  { value: '', label: 'All' },
  { value: 'added', label: 'Added' },
  { value: 'used', label: 'Used' },
];

/** The filter's choices, each with how many it has. */
export const walletFilters = (entries: CreatorWalletTransaction[]) =>
  FILTERS.map((option) => ({ ...option, count: inWalletFilter(entries, option.value).length }));

/** "3 entries". `all` is how many the server sent: older ones may be missing when it is full. */
export const entryCount = (count: number, all: number): string =>
  `${count} ${count === 1 ? 'entry' : 'entries'}${all >= WALLET_LIMIT ? ` from your latest ${WALLET_LIMIT}` : ''}`;
