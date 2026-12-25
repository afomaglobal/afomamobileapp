import type { GeoFields } from '../../../../utils/geoFields';
import type { UserRole } from '../../../auth/types';

/** Managed user roles — matches web `lib/select-option.js` userRole. */
export type AdminManagedUserRole = UserRole;

export type AdminUserRoleFilter = '' | 'customer' | 'seller' | 'affiliate';

/** The filters of the admin's user list; the server counts them. */
export type AdminUserListFilter = 'all' | 'waiting' | 'customer' | 'seller' | 'affiliate' | 'admin';
export type AdminUserCounts = Record<AdminUserListFilter, number>;

export interface AdminUserListItem extends GeoFields {
  _id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  DOB?: string;
  gender?: string;
  userRole?: AdminManagedUserRole;
  /** Affiliates only; missing = approved. */
  affiliateStatus?: 'Pending' | 'Approved' | 'Disapproved';
  /** Affiliates only: where they share links. */
  social_media?: string;
  social_media_handle?: string;
  /** Elevated admin permissions for managed admin users — not the acting admin's gate. */
  fullAccess?: boolean;
  userProfile?: string;
  country?: string;
  state?: string;
  city?: string;
  streetAddress?: string;
  ZipCode?: string;
  countryCode?: string;
  stateCode?: string;
  web3address?: string;
  networkType?: string;
}

export interface AdminUserListQuery {
  page: number;
  limit: number;
  search?: string;
  group?: Exclude<AdminUserListFilter, 'all'>;
  /** Adds the count of every filter. */
  summary?: 1;
}

export interface AdminUserListResponse {
  users?: AdminUserListItem[];
  totalUsers?: number;
  totalPages?: number;
  counts?: AdminUserCounts;
}

/** POST /users — create roles exclude seller (web create-user parity). */
export type AdminUserCreateRole = Extract<AdminManagedUserRole, 'customer' | 'affiliate' | 'admin'>;

export interface AdminUserWritePayload extends GeoFields {
  firstName: string;
  lastName: string;
  DOB?: string | null;
  gender?: string;
  email: string;
  phone: string;
  userRole: AdminManagedUserRole;
  fullAccess?: boolean;
  country: string;
  state: string;
  city: string;
  streetAddress: string;
  ZipCode: string;
  countryCode?: string;
  stateCode?: string;
  userProfile?: string;
}

export type AdminUserCreatePayload = Omit<AdminUserWritePayload, 'userRole'> & {
  userRole: AdminUserCreateRole;
};

export type AdminUserAdminUpdatePayload = AdminUserWritePayload;

export type AdminUserFormMode = 'create' | 'edit';
