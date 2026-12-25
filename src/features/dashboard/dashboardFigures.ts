import { formatLocalMoney } from '../../utils/currencyFormat';
import type { OrderGroup } from '../orders/utils/orderList';
import type { DashboardOrders, DashboardPerformance, DashboardPeriod, DashboardRankRow, DashboardSeries, DashboardWorkItem, SellerSetupStep } from './types';

/** What the dashboards show; the same rules and words as the website (lib/dashboard.js). */
export const DASHBOARD_PERIODS: { value: DashboardPeriod; label: string; now: string; before: string }[] = [
  { value: '7d', label: '7 Days', now: 'Last 7 days', before: 'The 7 days before' },
  { value: '30d', label: '30 Days', now: 'Last 30 days', before: 'The 30 days before' },
  { value: '12m', label: '12 Months', now: 'Last 12 months', before: 'The 12 months before' },
];

export const periodText = (period: DashboardPeriod) =>
  DASHBOARD_PERIODS.find((item) => item.value === period) ?? DASHBOARD_PERIODS[1];

type MetricKey = 'earned' | 'sales' | 'orders' | 'average' | 'commission' | 'items';

export interface DashboardMetric extends DashboardSeries {
  key: MetricKey;
  label: string;
  money: boolean;
  total: number;
  before: number;
  /** In percent; null when there was nothing before. */
  change: number | null;
}

const LABELS: Record<MetricKey, string> = {
  earned: 'Earned',
  sales: 'Sales',
  orders: 'Orders',
  average: 'Average order',
  commission: 'AFOMA commission',
  items: 'Items sold',
};
const ORDER: MetricKey[] = ['earned', 'sales', 'orders', 'average', 'commission', 'items'];

const sum = (list: number[]) => list.reduce((total, value) => total + value, 0);
const perOrder = (sales: number, orders: number) => (orders ? sales / orders : 0);

/**
 * At most four numbers: items sold only where the server leaves out AFOMA's commission. An affiliate's: what
 * they earned, and the sales they brought.
 */
export function metricsOf({ series }: Pick<DashboardPerformance, 'series'>): DashboardMetric[] {
  const { sales, orders } = series;
  const each = (list: keyof DashboardSeries) =>
    sales ? sales[list].map((value, i) => perOrder(value, orders[list][i])) : [];
  const all: Partial<Record<MetricKey, DashboardSeries>> = {
    ...series,
    ...(sales && !series.earned ? { average: { current: each('current'), previous: each('previous') } } : {}),
  };
  return ORDER.flatMap((key) => {
    const values = all[key];
    if (!values || (key === 'items' && all.commission)) {
      return [];
    }
    const totalOf = (list: keyof DashboardSeries) =>
      key === 'average' && sales ? perOrder(sum(sales[list]), sum(orders[list])) : sum(values[list]);
    const total = totalOf('current');
    const before = totalOf('previous');
    return [
      {
        key,
        label: key === 'sales' && series.earned ? 'Sales you brought' : LABELS[key],
        money: key !== 'orders' && key !== 'items',
        ...values,
        total,
        before,
        change: before ? Math.round(((total - before) / before) * 100) : null,
      },
    ];
  });
}

/** "18000" with commas, on every phone. */
export const countText = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** "1 order", "1,204 orders" */
export const countOf = (value: number, one: string, many: string) => `${countText(value)} ${value === 1 ? one : many}`;

export const metricText = (value: number, money: boolean, currency: string) =>
  money ? formatLocalMoney(value, currency) : countText(value);

/** The five rows with the highest `field`, of those that have any. */
export const rankedRows = (rows: DashboardRankRow[], field: 'amount' | 'sold' | 'orders') =>
  rows
    .filter((row) => (row[field] ?? 0) > 0)
    .sort((a, b) => (b[field] ?? 0) - (a[field] ?? 0) || (b.amount ?? 0) - (a.amount ?? 0))
    .slice(0, 5);

/** The first and last day of these days or months: { from: "2026-12-01", to: "2026-12-31" }. */
export function daysOf(keys: string[]): { from: string; to: string } {
  const last = keys[keys.length - 1];
  if (last.length > 7) {
    return { from: keys[0], to: last };
  }
  const [year, month] = last.split('-').map(Number);
  return { from: `${keys[0]}-01`, to: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10) };
}

/** The filter of the order list for a stage of the dashboard. */
export const stageFilter = (name: string) => name.toLowerCase() as OrderGroup;

const times = <T extends { amount?: number }>(row: T, rate: number): T =>
  row.amount == null ? row : { ...row, amount: row.amount * rate };
const seriesTimes = (series: DashboardSeries | undefined, rate: number) =>
  series && { current: series.current.map((n) => n * rate), previous: series.previous.map((n) => n * rate) };

/** An admin's figures, which are in CAD, in naira at `rate`. Without a rate: as they are. */
export function performanceInNaira(data: DashboardPerformance, rate?: number): DashboardPerformance {
  if (!rate) {
    return data;
  }
  const { series, rankings } = data;
  return {
    ...data,
    currency: 'NGN',
    series: { ...series, sales: seriesTimes(series.sales, rate), commission: seriesTimes(series.commission, rate) },
    bestSellers: data.bestSellers?.map((row) => times(row, rate)),
    rankings:
      rankings && Object.fromEntries(Object.entries(rankings).map(([key, rows]) => [key, rows.map((row) => times(row, rate))])),
  };
}

/** The same for the orders and the payouts that wait. */
export function overviewInNaira<T extends { work: DashboardWorkItem[]; orders: DashboardOrders }>(data: T, rate?: number): T {
  if (!rate) {
    return data;
  }
  return {
    ...data,
    work: data.work.map((item) => (item.amount == null ? item : { ...times(item, rate), currency: 'NGN' })),
    orders: { ...data.orders, currency: 'NGN', latest: data.orders.latest.map((order) => times(order, rate)) },
  };
}

export function changeText({ change, total, before }: Pick<DashboardMetric, 'change' | 'total' | 'before'>): {
  text: string;
  tone: 'up' | 'down' | null;
} {
  if (change === null) {
    return { text: total ? 'None before' : 'None yet', tone: null };
  }
  if (!change) {
    return { text: total === before ? 'No change' : 'About the same', tone: null };
  }
  return { text: `${countText(Math.abs(change))}%`, tone: change > 0 ? 'up' : 'down' };
}

/** Lines of the chart from 0 up: about four, at round numbers; whole ones when counting. */
export function chartTicks(highest: number, whole = false): number[] {
  if (!(highest > 0)) {
    return [0, 1];
  }
  const rough = highest / 4;
  const size = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 2.5, 5, 10].map((n) => n * size).find((n) => n >= rough * 0.999 && (!whole || Number.isInteger(n))) ?? 1;
  const count = Math.ceil(highest / step - 1e-9);
  return Array.from({ length: count + 1 }, (_, i) => Number((i * step).toPrecision(12)));
}

export function shortNumber(value: number): string {
  if (value >= 1e6) {
    return `${Number((value / 1e6).toFixed(1))}m`;
  }
  if (value >= 1000) {
    return `${Number((value / 1000).toFixed(1))}k`;
  }
  return String(Number(value.toFixed(2)));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-24": "24 Dec"; "2026-12": "Dec 2026", or `short`: "Dec". */
export function keyText(key: string, short = false): string {
  const [year, month, day] = key.split('-');
  const name = MONTHS[Number(month) - 1];
  if (day) {
    return `${Number(day)} ${name}`;
  }
  return short ? name : `${name} ${year}`;
}

/** Which points get a date below the chart: the first, the last and some in between. */
export function labelledPoints(count: number, wanted: number): number[] {
  const n = Math.min(count, wanted);
  if (n < 2) {
    return [0];
  }
  return [...new Set(Array.from({ length: n }, (_, i) => Math.round((i * (count - 1)) / (n - 1))))];
}

/** "Today, 09:12", "Yesterday, 18:40", "22 Dec", "22 Dec 2025" */
export function placedText(value: string | Date, now = new Date()): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((dayStart(now) - dayStart(date)) / 86400000);
  const two = (n: number) => String(n).padStart(2, '0');
  const time = `${two(date.getHours())}:${two(date.getMinutes())}`;
  if (days === 0) {
    return `Today, ${time}`;
  }
  if (days === 1) {
    return `Yesterday, ${time}`;
  }
  const text = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === now.getFullYear() ? text : `${text} ${date.getFullYear()}`;
}

export const workCount = (work: DashboardWorkItem[]) => sum(work.map((item) => item.count));

/** "16 things need you" */
export function workTitle(work: DashboardWorkItem[]): string {
  const count = workCount(work);
  if (!count) {
    return 'Nothing is waiting for you';
  }
  return `${countText(count)} ${count === 1 ? 'thing needs' : 'things need'} you`;
}

export const workDetail = (item: DashboardWorkItem) =>
  item.amount == null ? item.detail : `${formatLocalMoney(item.amount, item.currency)} ${item.detail}`;

const SETUP: Record<SellerSetupStep['key'], { title: string; detail: string; action: string }> = {
  shop: { title: 'Set up your shop', detail: 'Your details, policies and delivery', action: 'Set Up Shop' },
  account: { title: 'Add your payout account', detail: 'So we can pay you for each sale', action: 'Add Account' },
  product: { title: 'Add your first product', detail: 'Photos, a price and how many you have', action: 'Add Product' },
};
export const setupSteps = (setup: SellerSetupStep[]) => setup.map((step) => ({ ...step, ...SETUP[step.key] }));

export function stepsLeftText(setup: SellerSetupStep[]): string {
  const left = setup.filter((step) => !step.done).length;
  return left === 1 ? 'One step is left.' : `${['No', 'One', 'Two', 'Three'][left] ?? left} steps are left.`;
}
