import type { AdminCommissionDisplayRow } from '../types/adminCommission';

export function canInitiateAdminCommissionPayout(
  row: AdminCommissionDisplayRow,
  initiatingCommissionId: string | null,
): boolean {
  return (
    row.payoutStatus === 'Pending' &&
    !row.isPayout &&
    !row.heldUntil &&
    row.left?.cad !== 0 &&
    initiatingCommissionId !== row.commissionId
  );
}

export function canUpdateAdminCommissionPayoutStatus(
  row: AdminCommissionDisplayRow,
  updatingStatusCommissionId: string | null,
): boolean {
  return (
    row.payoutStatus !== 'Paid' &&
    row.payoutStatus !== 'Canceled' &&
    !row.heldUntil &&
    updatingStatusCommissionId !== row.commissionId
  );
}
