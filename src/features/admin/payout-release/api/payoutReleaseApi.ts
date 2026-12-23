import { apiGet, apiPost } from '../../../../services/api/request';
import type { PayoutsToRelease, ReleaseAnswer, ReleasePayee } from '../types/payoutRelease';

export async function getPayoutsToRelease(): Promise<PayoutsToRelease> {
  return apiGet<PayoutsToRelease>('/commission/to-release', { timeout: 120000 }, 'Could not load the payouts. Please try again.');
}

export async function postReleasePayout({ id, check }: ReleasePayee): Promise<ReleaseAnswer> {
  return apiPost<ReleaseAnswer>(
    '/commission/release',
    { id, check },
    { timeout: 120000 },
    'This payout could not be sent.',
  );
}
