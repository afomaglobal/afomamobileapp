import type { AdminProductCardAction } from '../../product-management/components/AdminProductCardActionsMenu';
import type { AdminCommissionDisplayRow } from '../types/adminCommission';
import {
  canInitiateAdminCommissionPayout,
  canUpdateAdminCommissionPayoutStatus,
} from './adminCommissionMutationGuards';

export function buildAdminCommissionCardActions(row: AdminCommissionDisplayRow): AdminProductCardAction[] {
  return [
    { id: 'view', label: 'View Details' },
    {
      id: 'preview',
      label: row.orderId ? 'Pay This Order' : 'Pay This',
      disabled: !canInitiateAdminCommissionPayout(row, null),
    },
    {
      id: 'edit',
      label: 'Change Payout Status',
      disabled: !canUpdateAdminCommissionPayoutStatus(row, null),
    },
  ];
}

export function getAdminCommissionMenuTitle(row: AdminCommissionDisplayRow): string {
  return `${row.recipientName} · ${row.source}`;
}
