import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  changeText, chartTicks, countOf, countText, daysOf, overviewInNaira, performanceInNaira, rankedRows, stageFilter, keyText, labelledPoints, metricText, metricsOf, placedText, setupSteps, shortNumber, stepsLeftText, workDetail, workTitle,
} from './dashboardFigures';
import type { DashboardWorkItem } from './types';

const series = {
  sales: { current: [100, 0, 200], previous: [50, 50, 50] },
  orders: { current: [1, 0, 2], previous: [1, 1, 1] },
  items: { current: [2, 0, 4], previous: [1, 1, 1] },
};
const item: DashboardWorkItem = { key: 'payouts', count: 6, label: 'Payouts to release', detail: 'in total', late: false };

test('seller: sales, orders, average order and items sold, compared with the period before', () => {
  const metrics = metricsOf({ series });
  assert.deepEqual(metrics.map((m) => [m.key, m.total, m.change]), [['sales', 300, 100], ['orders', 3, 0], ['average', 100, 100], ['items', 6, 100]]);
  assert.deepEqual(metrics[2].current, [100, 0, 100]);
});

test('admin: commission instead of items; without full access only counts', () => {
  assert.deepEqual(metricsOf({ series: { ...series, commission: series.sales } }).map((m) => m.key), ['sales', 'orders', 'average', 'commission']);
  assert.deepEqual(metricsOf({ series: { orders: series.orders, items: series.items } }).map((m) => m.key), ['orders', 'items']);
});

test('numbers, money and changes', () => {
  assert.equal(countText(1204567), '1,204,567');
  assert.equal(metricText(18000, true, 'NGN'), '₦18,000');
  assert.deepEqual(changeText({ change: -5, total: 1, before: 2 }), { text: '5%', tone: 'down' });
  assert.equal(changeText({ change: null, total: 5, before: 0 }).text, 'None before');
  assert.equal(shortNumber(12500), '12.5k');
});

test('chart lines and dates', () => {
  assert.deepEqual(chartTicks(0), [0, 1]);
  assert.deepEqual(chartTicks(3, true), [0, 1, 2, 3]);
  assert.deepEqual(chartTicks(100), [0, 25, 50, 75, 100]);
  assert.deepEqual(labelledPoints(30, 4), [0, 10, 19, 29]);
  assert.deepEqual([keyText('2026-12-04'), keyText('2026-12'), keyText('2026-12', true)], ['4 Dec', 'Dec 2026', 'Dec']);
  const now = new Date(2026, 11, 24, 12);
  assert.equal(placedText(new Date(2026, 11, 24, 9, 12), now), 'Today, 09:12');
  assert.equal(placedText(new Date(2026, 11, 23, 18, 40), now), 'Yesterday, 18:40');
  assert.equal(placedText(new Date(2025, 11, 2), now), '2 Dec 2025');
});

test('what waits and what a new shop has left', () => {
  assert.equal(workTitle([item, { ...item, count: 1 }]), '7 things need you');
  assert.equal(workTitle([]), 'Nothing is waiting for you');
  assert.equal(workDetail({ ...item, amount: 1286.4, currency: 'CAD' }), 'CAD 1,286.40 in total');
  const setup = [{ key: 'shop' as const, done: true }, { key: 'account' as const, done: false }];
  assert.equal(stepsLeftText(setup), 'One step is left.');
  assert.equal(setupSteps(setup)[1].action, 'Add Account');
});

test('affiliate: what they earned and the sales they brought, no average', () => {
  const { sales, orders } = series;
  assert.deepEqual(metricsOf({ series: { earned: sales, sales, orders } }).map((m) => [m.label, m.money]), [['Earned', true], ['Sales you brought', true], ['Orders', false]]);
});

test('rankings and the days a click opens', () => {
  const rows = [{ id: 'a', name: 'A', sold: 1, amount: 90 }, { id: 'b', name: 'B', sold: 5, amount: 20 }, { id: 'c', name: 'C', sold: 0, amount: 0 }];
  assert.deepEqual([rankedRows(rows, 'amount'), rankedRows(rows, 'sold')].map((list) => list.map((r) => r.id).join('')), ['ab', 'ba']);
  assert.deepEqual(rankedRows(rows, 'orders'), []);
  assert.deepEqual(daysOf(['2026-12-01', '2026-12-07']), { from: '2026-12-01', to: '2026-12-07' });
  assert.deepEqual(daysOf(['2026-02']), { from: '2026-02-01', to: '2026-02-28' });
  assert.equal(stageFilter('Pending'), 'pending');
  assert.deepEqual([countOf(1, 'order', 'orders'), countOf(1200, 'order', 'orders')], ['1 order', '1,200 orders']);
});

test('admin amounts in naira; counts stay', () => {
  const data = { keys: ['2026-12-24'], previousKeys: ['2026-12-23'], currency: 'CAD', series, rankings: { shops: [{ id: 's', name: 'S', sold: 2, amount: 3 }] }, bestSellers: [] };
  const ngn = performanceInNaira(data, 1000);
  assert.deepEqual([ngn.currency, ngn.series.sales?.current[0], ngn.series.orders.current[0], ngn.series.commission, ngn.rankings?.shops?.[0].amount, ngn.rankings?.shops?.[0].sold], ['NGN', 100000, 1, undefined, 3000, 2]);
  assert.equal(performanceInNaira(data), data);
  const latest = [{ id: 'o', number: 'AM1', buyer: 'Chi', shop: 'Ada', items: 'Mug', amount: 2, status: 'Pending', createdAt: '' }];
  const overview = overviewInNaira({ work: [{ ...item, amount: 2, currency: 'CAD' }, item], orders: { stages: [], leftOut: 0, currency: 'CAD', latest } }, 1000);
  assert.deepEqual([overview.work[0].amount, overview.work[0].currency, overview.work[1], overview.orders.latest[0].amount], [2000, 'NGN', item, 2000]);
});
