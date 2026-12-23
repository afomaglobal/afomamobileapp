export type PayoutMethodType = 'bank_account' | 'mobile_money';

/** The saved account, as the server shows it (never the full number). */
export interface PayoutAccount {
  type: PayoutMethodType;
  providerName: string;
  ending: string;
  holderName?: string;
  currency: string;
  /** Changed lately: nothing is paid out before this time. */
  holdUntil?: string;
  /** The last transfer to it didn't arrive. */
  failed?: boolean;
}

export interface PayoutCountry {
  currency: string;
  country: string;
  /** `showsName`: Korapay tells us the holder's name, so the seller confirms it instead of typing it. */
  methods: { type: PayoutMethodType; showsName: boolean }[];
}

/** GET /payout-account */
export interface PayoutAccountOverview {
  currency: string;
  /** False: no automatic payouts in the person's country, so AFOMA pays by hand. */
  automatic: boolean;
  countries: PayoutCountry[];
  account: PayoutAccount | null;
  suggestion: { bankName?: string; number?: string } | null;
  toCollect: { amount: number; currency: string }[];
}

export interface PayoutProvider {
  code: string;
  name: string;
}

export interface PayoutAccountDetails {
  currency: string;
  type: PayoutMethodType;
  providerCode: string;
  number: string;
  numberAgain?: string;
  holderName?: string;
}

/** POST /commission/pay: what paying this commission does (preview) or did. */
export interface PayoutPlan {
  name: string;
  amount: number;
  currency: string;
  method: 'transfer' | 'link' | 'hold';
  account?: PayoutAccount;
  message?: string;
}
