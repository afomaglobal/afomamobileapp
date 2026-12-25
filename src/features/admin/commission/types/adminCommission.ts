import type { CommissionLocalAmounts } from '../../utils/adminMoney';

/** Filters of the list; the server counts them. */
export type AdminCommissionFilter = 'all' | 'pending' | 'inprocess' | 'paid' | 'cancelled';
export type AdminCommissionPayeeFilter = 'all' | 'seller' | 'affiliate' | 'referral';
export type AdminCommissionCounts = Partial<Record<AdminCommissionFilter, number>>;

export interface AdminCommissionPartyRef {
  _id?: string;
  firstName?: string;
  lastName?: string;
  countryCode?: string;
  country?: {
    value?: string;
    code?: string;
    isoCode?: string;
  };
}

export interface AdminCommissionCartItem {
  orderQuantiy?: number;
  basePrice?: number;
  totalAmount?: number;
  maxQuantity?: number;
  remark?: string;
  productData?: {
    _id?: string;
    productName?: string;
    sku?: string;
    productStatus?: string;
    seller?: AdminCommissionPartyRef;
  };
  shippingService?: {
    carrier_name?: string;
  };
  shippingRate?: number | string;
}

export interface AdminCommissionOrderRef {
  _id?: string;
  orderNumber?: string;
  orderId?: string;
  cart?: AdminCommissionCartItem[];
  [key: string]: unknown;
}

/**
 * Raw commission document from GET /commission.
 * `orderId` may be populated (list) or a string id (GET /commission/:id).
 */
export interface AdminCommissionRecord {
  _id: string;
  orderId?: AdminCommissionOrderRef | string;
  seller?: AdminCommissionPartyRef;
  userId?: AdminCommissionPartyRef;
  commissionAmount?: number | string;
  payoutAmount?: number | string;
  /** Exact amount owed in the seller's currency, saved at the sale. */
  payoutAmountLocal?: number | null;
  payoutCurrency?: string;
  orderCurrency?: string;
  payoutAmountOrder?: number;
  commissionAmountOrder?: number;
  affiliateAmount?: number | string;
  referralAmount?: number | string;
  payoutStatus?: string;
  isPayout?: boolean;
  payoutDate?: string;
  /** What a record without an order is for. */
  rewardDescription?: string;
  /** A share of a subscription fee isn't paid before this day. */
  payableFrom?: string;
  /** What to check before paying an affiliate. */
  warnings?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminCommissionListQuery {
  page: number;
  limit: number;
  search?: string;
  filter?: Exclude<AdminCommissionFilter, 'all'>;
  role?: Exclude<AdminCommissionPayeeFilter, 'all'>;
}

export interface AdminCommissionListResponse {
  commissions?: AdminCommissionRecord[];
  totalCount?: number;
  totalPages?: number;
  counts?: AdminCommissionCounts;
}

export interface AdminCommissionTotalAmountResponse {
  totalCommission?: number | string;
}

export type AdminCommissionStatusMutation = 'Pending' | 'Paid';

export interface AdminCommissionUpdatePayoutStatusBody {
  newPayoutStatus: AdminCommissionStatusMutation;
}

export type AdminCommissionActionKind = 'initiate' | 'status';

export interface AdminCommissionActionError {
  commissionId: string;
  kind: AdminCommissionActionKind;
  message: string;
}

export type AdminCommissionDisplayType = 'seller' | 'affiliate' | 'referral';

/**
 * Mapped display row from raw commission documents.
 * `commissionId` always comes from the source record `_id` — never synthetic.
 */
export interface AdminCommissionDisplayRow {
  /** Source commission document `_id` for Phase 3 mutations. */
  commissionId: string;
  orderId: string;
  orderDisplayId: string;
  /** The order number, or what a payout without an order is for. */
  source: string;
  type: AdminCommissionDisplayType;
  payoutStatus: string;
  isPayout: boolean;
  commissionAmount: number;
  payoutAmount?: number;
  /** Seller rows: the same amounts in the seller's currency, when it is not CAD. */
  local?: CommissionLocalAmounts;
  affiliateAmount?: number;
  referralAmount?: number;
  /** Some items were paid before; `left` is what still has to be paid. */
  partPaid?: boolean;
  left?: { cad: number; local?: number | null };
  heldUntil?: string;
  warnings?: string[];
  recipientName: string;
  productNames: string;
  purchasedAt?: string;
  /** Stable FlatList key — commissionId + type (same order may yield multiple rows). */
  rowKey: string;
}

/** Navigation params — dashboard can preset the filter. */
export type AdminCommissionManagementParams = {
  initialFilter?: AdminCommissionFilter;
};

export type AdminCommissionDetailParams = {
  commissionId: string;
  displayType: AdminCommissionDisplayType;
  initialRow?: AdminCommissionDisplayRow;
};
