import type { PayoutAccount } from './payoutAccount';

/** GET /commission/{commissionId} — used by the public get-paid flow. */
export interface PayoutCommissionDetail {
  _id?: string;
  payoutStatus?: string;
  isPayout?: boolean;
  /** The order was cancelled or returned, so it can't be paid out. */
  onHold?: boolean;
  payoutAmount?: number | string;
  referralAmount?: number | string;
  /** The payee's saved payout account, as the emailed link may show it (no name). */
  account?: PayoutAccount | null;
  /** Only when signed in: whether this payout is the signed-in person's. */
  yours?: boolean;
  payout?: { amount?: number; currency?: string };
}

export type GetPaidUiState =
  | 'missing_token'
  | 'loading'
  | 'contact_support'
  | 'paid'
  | 'in_process'
  | 'on_hold'
  | 'cancelled'
  | 'actionable';
