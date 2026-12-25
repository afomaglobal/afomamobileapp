import type { AffiliateCommissionRecord, AffiliateEarningsTotal } from '../../services/types/commission';

/** GET …/performance and …/overview of the three dashboards (backend: controllers/dashboardController.js). */
export type DashboardPeriod = '7d' | '30d' | '12m';

export interface DashboardSeries {
  current: number[];
  previous: number[];
}

export interface DashboardBestSeller {
  id: string;
  name: string;
  sold: number;
  /** Missing for an admin without full access. */
  amount?: number;
  note?: string;
}

/** Of a buyer, `id` is one of their orders. */
export interface DashboardRankRow extends DashboardBestSeller {
  orders?: number;
  /** Of a product that still exists. */
  type?: string;
  slug?: string;
}

export type DashboardRanking = 'products' | 'shops' | 'buyers' | 'affiliates' | 'categories' | 'countries';

export interface DashboardPerformance {
  /** Days ("2026-12-24") or months ("2026-12"), oldest first. */
  keys: string[];
  previousKeys: string[];
  currency: string;
  series: {
    sales?: DashboardSeries;
    orders: DashboardSeries;
    items?: DashboardSeries;
    commission?: DashboardSeries;
    earned?: DashboardSeries;
  };
  /** Not for affiliates. */
  bestSellers?: DashboardBestSeller[];
  /** This and all below: missing from a server from before them. */
  rankings?: Partial<Record<DashboardRanking, DashboardRankRow[]>>;
  /** For admins who see money: naira for one CAD today, when there is a rate. */
  rates?: { NGN?: number };
  /** For sellers. */
  buyers?: { new: number; returning: number };
  notSelling?: { count: number; rows: { id: string; name: string; type?: string; note?: string }[] };
  /** For affiliates: what they earned by source. */
  from?: { key: string; amount: number; orders?: number }[];
}

export interface DashboardWorkItem {
  key: string;
  count: number;
  label: string;
  detail: string;
  late: boolean;
  amount?: number;
  currency?: string;
}

export interface DashboardOrder {
  id: string;
  number: string;
  buyer: string;
  shop: string;
  items: string;
  amount: number;
  status: string;
  createdAt: string;
}

export interface DashboardOrders {
  stages: { name: string; count: number }[];
  leftOut: number;
  /** The first of the 30 days ("2026-11-25"). */
  from?: string;
  currency: string;
  latest: DashboardOrder[];
}

export interface ShopToWatch {
  id: string;
  name: string;
  value: number;
}
export type ShopsToWatch = Record<'late' | 'cancelled' | 'quiet', { count: number; rows: ShopToWatch[] }>;

export interface AdminOverview {
  work: DashboardWorkItem[];
  orders: DashboardOrders;
  missedSearches: { query: string; count: number }[];
  people: { key: string; label: string; count: number; joined: number }[];
  shopsToWatch?: ShopsToWatch;
}

export interface SellerSetupStep {
  key: 'shop' | 'account' | 'product';
  done: boolean;
}

export interface SellerOverview {
  work: DashboardWorkItem[];
  orders: DashboardOrders;
  money: { currency: string; waiting: number | null; waitingOrders: number; paid: number | null };
  shop: { followers: number; rating: number | null; reviews: number; live: number; inReview: number };
  /** How many buyers have something of this shop saved or in their cart. */
  interest?: { buyers: number; products: number; waiting: number } | null;
  /** Steps for a shop without orders; null once it sells or is ready. */
  setup: SellerSetupStep[] | null;
}

export interface AffiliateOverview {
  currency: string;
  totals: Record<'pending' | 'inProcess' | 'paid', AffiliateEarningsTotal>;
  latest: AffiliateCommissionRecord[];
}
