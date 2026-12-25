import type { AppBadgeProps } from '../../../../components/ui/AppBadge';
import type {
  AdminSellerApprovalStatus,
  AdminSellerListItem,
} from '../types/adminSellerManagement';

export interface AdminSellerStatusChip {
  id: string;
  label: string;
  icon: string;
  tone: 'success' | 'info' | 'warning' | 'danger' | 'neutral';
}

export function resolveAdminSellerListStatusChips(
  seller: Pick<AdminSellerListItem, 'status' | 'shop_status'>,
): AdminSellerStatusChip[] {
  const chips: AdminSellerStatusChip[] = [];
  const approval = formatAdminSellerApprovalStatus(seller.status);

  chips.push({
    id: 'approval',
    label: approval,
    icon: approval === 'Approved' ? 'checkmark-circle-outline' : 'time-outline',
    tone:
      approval === 'Approved'
        ? 'success'
        : approval === 'Disapproved'
          ? 'warning'
          : 'neutral',
  });

  chips.push({
    id: 'shop',
    label: isAdminSellerShopVisible(seller) ? 'Visible' : 'Hidden',
    icon: isAdminSellerShopVisible(seller) ? 'eye-outline' : 'eye-off-outline',
    tone: isAdminSellerShopVisible(seller) ? 'info' : 'neutral',
  });

  return chips;
}

export function formatAdminSellerJoinedDate(value?: string): string {
  if (!value?.trim()) {
    return '—';
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value.trim();
  }

  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    year: 'numeric',
  });
}

export function formatAdminSellerLocation(
  seller: Pick<AdminSellerListItem, 'city' | 'state' | 'country'>,
): string {
  const parts = [seller.city, seller.state, seller.country].filter(Boolean).map((part) => part?.trim());
  return parts.length > 0 ? parts.join(', ') : '—';
}

export function getAdminSellerDisplayName(seller: Pick<AdminSellerListItem, 'firstName' | 'lastName' | 'storeTitle'>): string {
  const fullName = [seller.firstName, seller.lastName].filter(Boolean).join(' ').trim();
  if (fullName) {
    return fullName;
  }

  if (seller.storeTitle?.trim()) {
    return seller.storeTitle.trim();
  }

  return 'Unnamed seller';
}

export function isAdminSellerShopVisible(
  seller?: Pick<AdminSellerListItem, 'shop_status'> | null,
): boolean {
  return Number(seller?.shop_status) !== 0;
}

export function getAdminSellerShopVisibilityLabel(
  seller?: Pick<AdminSellerListItem, 'shop_status'> | null,
): 'Visible' | 'Hidden' {
  return isAdminSellerShopVisible(seller) ? 'Visible' : 'Hidden';
}

export function formatAdminSellerApprovalStatus(status?: AdminSellerApprovalStatus): string {
  if (!status?.trim()) {
    return 'Pending';
  }

  return status.trim();
}

export function approvalStatusBadgeVariant(
  status?: AdminSellerApprovalStatus,
): NonNullable<AppBadgeProps['variant']> {
  const normalized = formatAdminSellerApprovalStatus(status);

  if (normalized === 'Approved') {
    return 'success';
  }

  if (normalized === 'Disapproved') {
    return 'danger';
  }

  if (normalized === 'Pending') {
    return 'warning';
  }

  return 'neutral';
}

export function shopVisibilityBadgeVariant(
  seller?: Pick<AdminSellerListItem, 'shop_status'> | null,
): NonNullable<AppBadgeProps['variant']> {
  return isAdminSellerShopVisible(seller) ? 'success' : 'neutral';
}
