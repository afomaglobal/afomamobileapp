/** GET …/performance and …/overview of the two dashboards (backend: controllers/dashboardController.js). */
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

export interface DashboardPerformance {
  /** Days ("2026-12-24") or months ("2026-12"), oldest first. */
  keys: string[];
  previousKeys: string[];
  currency: string;
  series: {
    sales?: DashboardSeries;
    orders: DashboardSeries;
    items: DashboardSeries;
    commission?: DashboardSeries;
  };
  bestSellers: DashboardBestSeller[];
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
  currency: string;
  latest: DashboardOrder[];
}

export interface AdminOverview {
  work: DashboardWorkItem[];
  orders: DashboardOrders;
  missedSearches: { query: string; count: number }[];
  people: { key: string; label: string; count: number; joined: number }[];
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
  /** Steps for a shop without orders; null once it sells or is ready. */
  setup: SellerSetupStep[] | null;
}
