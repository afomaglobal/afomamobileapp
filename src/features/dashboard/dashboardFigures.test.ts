import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  changeText, chartTicks, countText, keyText, labelledPoints, metricText, metricsOf, placedText, setupSteps, shortNumber, stepsLeftText, workDetail, workTitle,
} from './dashboardFigures';

const series = {
  sales: { current: [100, 0, 200], previous: [50, 50, 50] },
  orders: { current: [1, 0, 2], previous: [1, 1, 1] },
  items: { current: [2, 0, 4], previous: [1, 1, 1] },
};
const item = { key: 'payouts', count: 6, label: 'Payouts to release', detail: 'in total', late: false };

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
