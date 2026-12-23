import type { GetPaidUiState, PayoutCommissionDetail } from '../types/payoutCommission';

const SUPPORT = 'Contact support if you think this is wrong.';

/** Same wording as the web page (lib/getPaid.js there). */
export const GET_PAID_MESSAGES = {
  paid: {
    title: "You've Been Paid",
    body: "Your money was sent. If you don't see it yet, please check with your bank or mobile money provider.",
  },
  inProcess: {
    title: 'Your Money Is on the Way',
    body: "You don't need to do anything. We'll email you when it arrives.",
  },
  onHold: {
    title: 'Payout On Hold',
    body: `This order was cancelled or returned, so it can't be paid out. ${SUPPORT}`,
  },
  cancelled: {
    title: 'Payout Cancelled',
    body: `This order was cancelled, so there is nothing to pay out. ${SUPPORT}`,
  },
  contactSupport: {
    title: 'Payout Not Loaded',
    body: 'Please use the link in our latest email, or contact support.',
  },
  missingToken: {
    title: 'Link Not Complete',
    body: 'Please open the link in your payout email again.',
  },
} as const;

export function resolveGetPaidUiState(
  commissionId: string | null,
  commission: PayoutCommissionDetail | null,
  isLoading: boolean,
  loadError: string | null,
): GetPaidUiState {
  if (!commissionId) {
    return 'missing_token';
  }

  if (isLoading && !commission) {
    return 'loading';
  }

  if (!commission) {
    return 'contact_support';
  }

  if (commission.onHold) {
    return 'on_hold';
  }

  if (commission.payoutStatus === 'Paid') {
    return 'paid';
  }

  if (commission.payoutStatus === 'InProcess' || commission.isPayout) {
    return 'in_process';
  }

  if (commission.payoutStatus === 'Canceled' || commission.payoutStatus === 'Cancelled') {
    return 'cancelled';
  }

  return 'actionable';
}

export function getGetPaidStatusMessage(
  uiState: GetPaidUiState,
  loadError: string | null,
): { title: string; body: string } {
  switch (uiState) {
    case 'paid':
      return GET_PAID_MESSAGES.paid;
    case 'in_process':
      return GET_PAID_MESSAGES.inProcess;
    case 'on_hold':
      return GET_PAID_MESSAGES.onHold;
    case 'cancelled':
      return GET_PAID_MESSAGES.cancelled;
    case 'missing_token':
      return GET_PAID_MESSAGES.missingToken;
    case 'contact_support':
      return {
        title: GET_PAID_MESSAGES.contactSupport.title,
        body: loadError?.trim() || GET_PAID_MESSAGES.contactSupport.body,
      };
    default:
      return { title: '', body: '' };
  }
}
