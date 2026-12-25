import { apiGet, apiPost, apiPut } from '../../../../services/api/request';
import type {
  AdminCommissionListQuery,
  AdminCommissionListResponse,
  AdminCommissionRecord,
  AdminCommissionStatusMutation,
  AdminCommissionTotalAmountResponse,
  AdminCommissionUpdatePayoutStatusBody,
} from '../types/adminCommission';
import type { PayoutPlan } from '../../../payout/types/payoutAccount';

/** GET /commission?view=payouts — the records of one page of payouts, with the counts of the filters. */
export async function getAdminCommissionPage(query: AdminCommissionListQuery): Promise<AdminCommissionListResponse> {
  return apiGet<AdminCommissionListResponse>(
    '/commission',
    { params: { view: 'payouts', summary: 1, ...query } },
    'Failed to load commissions',
  );
}

/** GET /commission/total/amount — platform commission summary card (web parity). */
export async function getAdminCommissionTotalAmount(): Promise<AdminCommissionTotalAmountResponse> {
  return apiGet<AdminCommissionTotalAmountResponse>(
    '/commission/total/amount',
    undefined,
    'Failed to load total commission',
  );
}

/** GET /commission/:id — reconcile single commission after initiate (orderId may be sparse). */
export async function getAdminCommissionById(commissionId: string): Promise<AdminCommissionRecord> {
  return apiGet<AdminCommissionRecord>(
    `/commission/${encodeURIComponent(commissionId)}`,
    undefined,
    'Failed to load commission',
  );
}

/**
 * POST /commission/pay — pays the payee's whole share of the order into their saved account, or emails
 * a link when they have none. With `preview` nothing is sent: the answer says what would happen.
 */
export async function postAdminCommissionPay(commissionId: string, preview: boolean): Promise<PayoutPlan> {
  return apiPost<PayoutPlan>(
    '/commission/pay',
    { _id: commissionId, preview },
    { timeout: 120000 },
    'The payout could not be sent. Please try again.',
  );
}

/** PUT /commission/updatePayoutStatus/:id — manual payout status toggle. */
export async function putAdminCommissionPayoutStatus(
  commissionId: string,
  newPayoutStatus: AdminCommissionStatusMutation,
): Promise<AdminCommissionRecord> {
  const body: AdminCommissionUpdatePayoutStatusBody = { newPayoutStatus };
  return apiPut<AdminCommissionRecord>(
    `/commission/updatePayoutStatus/${encodeURIComponent(commissionId)}`,
    body,
    undefined,
    'Failed to update payout status',
  );
}
