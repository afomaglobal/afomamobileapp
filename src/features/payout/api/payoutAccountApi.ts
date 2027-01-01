import { apiGet, apiPost, apiPut } from '../../../services/api/request';
import type {
  PayoutAccount,
  PayoutAccountDetails,
  PayoutAccountOverview,
  PayoutMethodType,
  PayoutProvider,
} from '../types/payoutAccount';

/** The signed-in person's payout account (server: routes/payoutAccountRoute.js). */
const SLOW = { timeout: 60000 }; // the server asks Korapay
const FALLBACK = 'Something went wrong. Please try again in a few minutes.';

export function getPayoutAccount(): Promise<PayoutAccountOverview> {
  return apiGet<PayoutAccountOverview>('/payout-account', undefined, FALLBACK);
}

/** For admins: how a seller is paid. */
export function getSellerPayout(sellerId: string): Promise<{ automatic: boolean; account: PayoutAccount | null }> {
  return apiGet(`/payout-account/seller/${sellerId}`, undefined, FALLBACK);
}

export async function getPayoutProviders(currency: string, type: PayoutMethodType): Promise<PayoutProvider[]> {
  const response = await apiGet<{ providers?: PayoutProvider[] }>(
    '/payout-account/providers',
    { ...SLOW, params: { currency, type } },
    FALLBACK,
  );
  return response.providers ?? [];
}

export function checkPayoutAccount(
  details: PayoutAccountDetails,
): Promise<{ holderName: string | null; providerName: string; ending: string }> {
  return apiPost('/payout-account/check', details, SLOW, FALLBACK);
}

export function savePayoutAccount(details: PayoutAccountDetails): Promise<PayoutAccountOverview> {
  return apiPut<PayoutAccountOverview>('/payout-account', details, SLOW, FALLBACK);
}

/** Sends everything that is waiting to the saved account. `left`: payouts that could not be sent. */
export function collectPayouts(): Promise<{ sent: number; left: number; message?: string }> {
  return apiPost('/payout-account/collect', {}, { timeout: 120000 }, FALLBACK);
}

/** From the emailed link: its signed token can only pay into the payee's own saved account. */
export function sendLinkedPayout(token: string): Promise<{ payoutStatus?: string }> {
  return apiPost(
    '/commission/korapay-payout-request',
    { reference: token },
    { headers: { 'x-payout-token': token }, timeout: 120000 },
    'We lost the connection. Open the link in your email again to see if your payout went through.',
  );
}
