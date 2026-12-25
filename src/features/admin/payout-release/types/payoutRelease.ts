import type { PayoutAccount } from '../../../payout/types/payoutAccount';

export type ReleasePayeeType = 'seller' | 'affiliate' | 'referral';

/** Everything one person can be paid now in one currency. */
export interface ReleasePayee {
  id: string;
  /** Sent back when paying, so nobody is paid something else than the admin saw. */
  check: string;
  type: ReleasePayeeType;
  name: string;
  email: string | null;
  amount: number;
  currency: string;
  method: 'transfer' | 'link' | 'hold' | 'byHand' | 'noEmail';
  account: PayoutAccount | null;
  /** A link that was sent and still works. */
  linkSentAt: string | null;
  warnings: string[];
  orders: { orderNo: string | null; title?: string; amount: number; currency: string }[];
}

export type KorapayBalances = Record<string, { available: number; pending: number }>;

/** GET /commission/to-release */
export interface PayoutsToRelease {
  people: ReleasePayee[];
  /** Payouts that wait for delivery or a refund time. */
  waiting: number;
  /** Null when Korapay couldn't be asked. */
  balances: KorapayBalances | null;
}

/** POST /commission/release */
export interface ReleaseAnswer {
  method: 'transfer' | 'link';
  amount: number;
  currency: string;
  message?: string;
}

export interface ReleaseResult {
  person: ReleasePayee;
  ok: boolean;
  link?: boolean;
  text: string;
}
