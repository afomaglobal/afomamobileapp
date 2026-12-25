import type { ListingGroup } from '../../../../services/types/common';
import type { ListingCounts, Product } from '../../../../services/types/product';

/** Approval workflow — independent from store visibility (`status` number on product). */
export type AdminProductApprovalFilter =
  | ''
  | 'Approved'
  | 'Pending'
  | 'Review'
  | 'Disapproved'
  | 'Draft';

/** Store visibility filter — maps to API query `status` (Active / Inactive). */
export type AdminProductInventoryFilter = '' | 'Active' | 'Inactive';

/** Platform listing list scope — maps to API query `view` (web admin product index). */
export type AdminListingKindFilter = 'all' | 'products' | 'services';

export interface AdminProductListItem extends Product {}

export interface AdminProductListQuery {
  page: number;
  limit: number;
  /** When set, API returns only product or service listings. */
  view?: Extract<AdminListingKindFilter, 'products' | 'services'>;
  search?: string;
  /** Only this group of listings, e.g. the ones to approve. */
  group?: ListingGroup;
}

export interface AdminProductListResponse {
  products: AdminProductListItem[];
  /** How many listings each filter has. */
  counts?: ListingCounts;
  totalProducts: number;
  totalPages: number;
}

export interface AdminProductManagementParams {
  /** Lock list to products or services (from Listing Management hub). */
  listingKind?: Extract<AdminListingKindFilter, 'products' | 'services'>;
  /** Filter to open with, e.g. from the dashboard. */
  initialFilter?: ListingGroup;
}

export type AdminProductDetail = Product;
