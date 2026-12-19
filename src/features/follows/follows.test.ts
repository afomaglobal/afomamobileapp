import assert from 'node:assert/strict';
import Module from 'node:module';
import { beforeEach, describe, it } from 'node:test';

/** Only the phone and the network are stand-ins; the app's own code runs unchanged. */
type Row = { isOpen: boolean; shop: { _id: string } };
type Waiting = { name: string; answer: (value?: unknown) => void; fail: () => void };

const memory = new Map<string, string>();
let requests: Waiting[] = [];
let alerts: string[] = [];
let pushRegistrations: string[] = [];
let visits: unknown[][] = [];
let navigationReady = true;
let products: Record<string, unknown> = {};

const waitFor = (name: string) => (id = '') =>
  new Promise((resolve, reject) => {
    requests.push({ name: `${name}${id}`, answer: resolve, fail: () => reject(new Error('No connection')) });
  });

const standIns: Record<string, unknown> = {
  '@react-native-async-storage/async-storage': {
    __esModule: true,
    default: {
      getItem: async (key: string) => memory.get(key) ?? null,
      setItem: async (key: string, value: string) => void memory.set(key, value),
    },
  },
  'react-native': { Alert: { alert: (title: string) => alerts.push(title) } },
  followsApi: { getFollowedShops: waitFor('list'), followShop: waitFor('follow '), unfollowShop: waitFor('unfollow ') },
  pushNotifications: { syncDevicePushRegistration: async (userId: string) => void pushRegistrations.push(userId) },
  productsApi: {
    getProductById: async (id: string) => {
      if (!products[id]) throw new Error('Not found');
      return products[id];
    },
  },
  marketplaceNavigationRef: {
    marketplaceNavigationRef: { isReady: () => navigationReady, navigate: (...args: unknown[]) => visits.push(args) },
  },
};
const moduleLoader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown };
const originalLoad = moduleLoader._load;
moduleLoader._load = function (request: string, ...rest: unknown[]) {
  return standIns[request] ?? standIns[request.split('/').pop() ?? ''] ?? originalLoad.call(this, request, ...rest);
};

const { load, store, toggle } = require('./followedShopsStore');
const {
  areAnyPushNotificationsEnabled,
  getNotificationPreferences,
  setNotificationPreferences,
} = require('../../services/push/notificationPreferencesStorage');
const {
  flushPendingPushNavigation,
  navigateToBellNotificationsFromPush,
  navigateToNewListingsFromPush,
} = require('../../services/push/pushNavigation');
const { openNewListings } = require('../notifications/utils/openNewListings');
const { isPublicCatalogGetPath } = require('../../services/api/publicCatalogPaths');

const row = (id: string): Row => ({ isOpen: true, shop: { _id: id } });
const settle = () => new Promise((done) => setTimeout(done, 0));
const next = (name: string): Waiting => {
  const index = requests.findIndex((request) => request.name === name);
  assert.ok(index >= 0, `expected "${name}", waiting: ${requests.map((request) => request.name)}`);
  return requests.splice(index, 1)[0];
};

/** The button loads the list before anyone can tap it. */
const signedIn = async (...shops: Row[]) => {
  void load('u1');
  next('list').answer(shops);
  await settle();
};

beforeEach(async () => {
  await load(undefined); // signed out: empties the list
  requests = [];
  alerts = [];
  pushRegistrations = [];
  visits = [];
  navigationReady = true;
  products = {};
  memory.clear();
});

describe('followed shops', () => {
  it('loads once for many buttons', async () => {
    void load('u1');
    void load('u1');
    next('list').answer([row('a')]);
    await settle();
    void load('u1');
    assert.equal(requests.length, 0);
    assert.deepEqual([...store.ids], ['a']);
  });

  it('shows a follow straight away, then registers the phone for alerts', async () => {
    await signedIn();
    const done = toggle('u1', 'a');
    assert.ok(store.ids.has('a'));
    next('follow a').answer();
    await done;
    assert.ok(store.ids.has('a'));
    assert.deepEqual(pushRegistrations, ['u1']);
  });

  it('puts a failed tap back and says so', async () => {
    await signedIn();
    const done = toggle('u1', 'a');
    next('follow a').fail();
    await done;
    assert.ok(!store.ids.has('a'));
    assert.equal(alerts.length, 1);
    assert.deepEqual(pushRegistrations, []);
  });

  it('ignores a second tap while the first is saving', async () => {
    await signedIn();
    const done = toggle('u1', 'a');
    await toggle('u1', 'a');
    assert.equal(requests.length, 1);
    next('follow a').answer();
    await done;
  });

  it('keeps a follow saved while an older list was still loading', async () => {
    void load('u1');
    const oldList = next('list');
    const done = toggle('u1', 'b');
    next('follow b').answer();
    await done;
    oldList.answer([row('a')]);
    await settle();
    assert.ok(store.ids.has('b'));
    next('list').answer([row('b'), row('a')]);
    await settle();
    assert.deepEqual([...store.ids], ['b', 'a']);
    assert.equal(store.isLoading, false);
  });

  it('keeps showing a tap that is still saving when the list arrives', async () => {
    void load('u1');
    const done = toggle('u1', 'b');
    next('list').answer([row('a')]);
    await settle();
    assert.ok(store.ids.has('b'));
    next('follow b').answer();
    await done;
    assert.ok(store.ids.has('b'));
  });

  it('puts a failed unfollow back', async () => {
    await signedIn(row('a'));
    const done = toggle('u1', 'a');
    assert.ok(!store.ids.has('a'));
    next('unfollow a').fail();
    await done;
    assert.ok(store.ids.has('a'));
  });

  it('never shows one account the shops of another', async () => {
    void load('u1');
    const first = next('list');
    void load('u2');
    next('list').answer([row('b')]);
    first.answer([row('a')]);
    await settle();
    assert.deepEqual([...store.ids], ['b']);
  });

  it('can be loaded again after an error', async () => {
    void load('u1');
    next('list').fail();
    await settle();
    assert.ok(store.error);
    void load('u1', true);
    next('list').answer([]);
    await settle();
    assert.equal(store.error, null);
    assert.equal(store.isLoaded, true);
  });
});

describe('"Shops you follow" switch', () => {
  const KEY = 'afoma.notification.preferences';

  it('is on at first, and follows the offers switch saved by an older app version', async () => {
    assert.equal((await getNotificationPreferences()).followedShops, true);
    memory.set(KEY, JSON.stringify({ marketplaceOffers: false }));
    assert.equal((await getNotificationPreferences()).followedShops, false);
  });

  it('is its own switch once set', async () => {
    await setNotificationPreferences({ marketplaceOffers: false, followedShops: true });
    const saved = await getNotificationPreferences();
    assert.deepEqual([saved.marketplaceOffers, saved.followedShops], [false, true]);
  });

  it('keeps the phone registered when it is the only one on', async () => {
    await setNotificationPreferences({ chatMessages: false, marketplaceOffers: false, orderUpdates: false, followedShops: true });
    assert.equal(await areAnyPushNotificationsEnabled(), true);
    await setNotificationPreferences({ followedShops: false });
    assert.equal(await areAnyPushNotificationsEnabled(), false);
  });
});

describe('tapping a push alert', () => {
  const product = ['Shopping', { screen: 'ProductDetail', params: { productId: 'p1' } }];

  it('opens the product, or the shop when there are several', () => {
    navigateToNewListingsFromPush({ productId: 'p1', shopSlug: 'ada' });
    navigateToNewListingsFromPush({ shopSlug: 'ada' });
    assert.deepEqual(visits, [product, ['Shopping', { screen: 'SellerShop', params: { slug: 'ada' } }]]);
  });

  it('waits until the app has started, then opens once', () => {
    navigationReady = false;
    navigateToNewListingsFromPush({ productId: 'p1' });
    assert.equal(visits.length, 0);
    navigationReady = true;
    flushPendingPushNavigation();
    flushPendingPushNavigation();
    assert.deepEqual(visits, [product]);
  });

  it('a later tap on another alert wins', () => {
    navigationReady = false;
    navigateToNewListingsFromPush({ productId: 'p1' });
    navigateToBellNotificationsFromPush();
    navigationReady = true;
    flushPendingPushNavigation();
    assert.equal(visits.length, 1);
    assert.notDeepEqual(visits[0], product);
  });
});

describe('opening an alert from the bell', () => {
  const open = (notification: object) =>
    openNewListings({ navigate: (...args: unknown[]) => visits.push(args) }, { _id: 'n', ...notification });

  it('opens the product', async () => {
    products.p1 = { _id: 'p1', slug: 'mug', productType: 'Standard' };
    await open({ productIds: ['p1'], link: '/category/home/mugs/mug' });
    assert.deepEqual(visits, [['ProductDetail', { productId: 'p1', slug: 'mug' }]]);
  });

  it('opens a service on the service screen', async () => {
    products.s1 = { _id: 's1', slug: 'braids', productType: 'Service', Category: { slug: 'beauty' }, SubCategory: { slug: 'hair' } };
    await open({ productIds: ['s1'] });
    assert.equal(visits[0][0], 'ServiceDetail');
  });

  it('opens the shop when there are several', async () => {
    await open({ productIds: ['p1', 'p2'], link: '/shop/ada' });
    assert.deepEqual(visits, [['SellerShop', { slug: 'ada' }]]);
  });

  it('reports a product that is gone, so the screen can say so', async () => {
    await assert.rejects(open({ productIds: ['gone'] }));
    assert.equal(visits.length, 0);
  });
});

it('only the follower count is asked without signing in', () => {
  assert.equal(isPublicCatalogGetPath('/follows/count/abc'), true);
  assert.equal(isPublicCatalogGetPath('/follows'), false);
  assert.equal(isPublicCatalogGetPath('/follows/my-shop/count'), false);
});
