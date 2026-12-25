import '../../testing/nativeStub';

import assert from 'node:assert/strict';
import Module from 'node:module';
import { beforeEach, test } from 'node:test';

/** What the phone keeps. Set up before the code that uses it is loaded. */
const saved = new Map<string, string>();
const loader = Module as unknown as { _load: (name: string, ...rest: unknown[]) => unknown };
const load = loader._load;
loader._load = (name, ...rest) =>
  name === '@react-native-async-storage/async-storage'
    ? {
        __esModule: true,
        default: {
          getItem: async (key: string) => saved.get(key) ?? null,
          setItem: async (key: string, value: string) => void saved.set(key, value),
          removeItem: async (key: string) => void saved.delete(key),
        },
      }
    : load(name, ...rest);

/* eslint-disable @typescript-eslint/no-require-imports */
const { apiClient } = require('../../services/api/client') as typeof import('../../services/api/client');
const { registerSeller } = require('../auth/api/registrationApi') as typeof import('../auth/api/registrationApi');
const { sanitizeAdminCommissionRateInput } = require('../admin/settings/utils/adminCommissionRateInput') as typeof import('../admin/settings/utils/adminCommissionRateInput');
const { validateAdminCommissionRateValue } = require('../admin/settings/utils/adminSettingsContent') as typeof import('../admin/settings/utils/adminSettingsContent');
const { fetchAffiliateLinks, fetchShortLink } = require('./api/affiliateApi') as typeof import('./api/affiliateApi');
const { affiliateCodeInUrl, affiliateUrl, fullLink, loadAffiliate, lookUpAffiliate, rememberAffiliateFromUrl, shortCodeInUrl } =
  require('./utils/affiliateLink') as typeof import('./utils/affiliateLink');

const { linkToShare } = require('../products/utils/shareProduct') as typeof import('../products/utils/shareProduct');

const SITE = affiliateUrl('/', 'NGOZI')!.replace('/?ref=NGOZI', '');
const CODES: Record<string, string> = { NGOZI: 'Ngozi', BOLA: 'Bola' };
let sent: Array<{ method?: string; url?: string; body?: unknown }> = [];
let down = false;
let short: unknown;
let refusal: { status: number; data: unknown } | undefined;
apiClient.interceptors.request.clear(); // reads the phone's sign-in
apiClient.defaults.adapter = async (config) => {
  sent.push({ method: config.method, url: config.url, body: config.data && JSON.parse(String(config.data)) });
  const code = config.url?.match(/^\/affiliates\/code\/(.+)$/)?.[1];
  const answer = down
    ? { status: 500, data: {} }
    : config.url?.includes('/short') && !refusal
    ? { status: short ? 200 : 404, data: short ?? {} }
    : refusal ?? (code && !CODES[code] ? { status: 404, data: { message: 'No affiliate' } } : { status: 200, data: code ? { code, firstName: CODES[code] } : {} });
  const response = { ...answer, statusText: '', headers: {}, config };
  if (answer.status >= 400) throw Object.assign(new Error('failed'), { isAxiosError: true, config, response });
  return response;
};
beforeEach(() => {
  saved.clear();
  sent = [];
  down = false;
  short = undefined;
  refusal = undefined;
});

test('the code is read from a link, and other uses of ref= are not codes', () => {
  for (const url of ['/product/mug?ref=ngozi', '/shop/ada?color=red&ref=NGOZI', '/product/mug?ref=NGOZI#top']) assert.equal(affiliateCodeInUrl(SITE + url), 'NGOZI', url);
  for (const url of [null, '', SITE, `${SITE}/?ref=search_bar`, `${SITE}/?ref=`, `${SITE}/?href=NGOZI`, `${SITE}/?ref=%00`]) assert.equal(affiliateCodeInUrl(url), null, String(url));
});

test('opening a link remembers the affiliate for 30 days; the last one wins', async (t) => {
  assert.equal(await loadAffiliate(), null);
  await rememberAffiliateFromUrl(`${SITE}/product/mug?ref=ngozi`);
  assert.deepEqual(await loadAffiliate(), { code: 'NGOZI', firstName: 'Ngozi' });
  await rememberAffiliateFromUrl(`${SITE}/shop/ada?ref=BOLA`);
  assert.equal((await loadAffiliate())?.code, 'BOLA');

  const now = Date.now();
  const clock = t.mock.method(Date, 'now', () => now + 29 * 864e5);
  assert.equal((await loadAffiliate())?.code, 'BOLA');
  clock.mock.mockImplementation(() => now + 31 * 864e5);
  assert.equal(await loadAffiliate(), null);
});

test('a wrong code never replaces a real one, and a link without one asks nothing', async () => {
  await rememberAffiliateFromUrl(`${SITE}/?ref=NGOZI`);
  await rememberAffiliateFromUrl(`${SITE}/?ref=NOBODY`);
  await rememberAffiliateFromUrl(`${SITE}/product/mug`);
  assert.equal((await loadAffiliate())?.code, 'NGOZI');
  assert.equal(sent.length, 2);
});

test("no connection: the code is kept, the server checks it at checkout; damaged data is ignored", async () => {
  down = true;
  await rememberAffiliateFromUrl(`${SITE}/?ref=NGOZI`);
  assert.equal((await loadAffiliate())?.code, 'NGOZI');
  assert.deepEqual(await lookUpAffiliate('NGOZI'), {});
  for (const key of saved.keys()) saved.set(key, '{broken');
  assert.equal(await loadAffiliate(), null);
});

test('links to any AFOMA page carry the code, the same as on the website', () => {
  const cases: Array<[string, string | null]> = [
    ['/product/mug', '/product/mug?ref=NGOZI'],
    [` ${SITE.replace('https://', '')}/shop/ada `, '/shop/ada?ref=NGOZI'],
    [`${SITE}/shop?color=red&ref=BOLA#top`, '/shop?color=red&ref=NGOZI#top'],
    [SITE, '/?ref=NGOZI'],
    ['', null],
    ['mug', null],
    ['https://example.com/product/mug', null],
    [`${SITE}.evil.test/x`, null],
    [`https://example.com/?u=${SITE}`, null],
  ];
  for (const [address, link] of cases) assert.equal(affiliateUrl(address, 'NGOZI'), link && SITE + link, address);
});

test('a new seller sends the affiliate code', async () => {
  const form = { firstName: 'Sade', lastName: 'Bello', email: 'sade@x.test', userRole: 'seller' as const, country: 'Nigeria', countryCode: 'NG', affiliateCode: 'NGOZI' };
  await registerSeller(form as Parameters<typeof registerSeller>[0]);
  assert.equal(sent[0].url, '/sellers');
  assert.equal((sent[0].body as typeof form).affiliateCode, 'NGOZI');
});

test('the refusal of an affiliate who is not approved yet reaches the page', async () => {
  refusal = { status: 403, data: { message: 'Your affiliate account is not approved yet.', code: 'AFFILIATE_NOT_APPROVED' } };
  await assert.rejects(fetchAffiliateLinks(), /not approved yet/);
});

test('admin rates: sales up to 9%, subscriptions up to 50%', () => {
  assert.equal(sanitizeAdminCommissionRateInput('12', 'affiliate-commission'), '9');
  assert.equal(sanitizeAdminCommissionRateInput('12', 'affiliate-seller-commission'), '12');
  assert.equal(sanitizeAdminCommissionRateInput('80', 'affiliate-seller-commission'), '50');
  assert.match(String(validateAdminCommissionRateValue(10, 'affiliate-commission')), /0 and 9%/);
  assert.equal(validateAdminCommissionRateValue(50, 'affiliate-seller-commission'), null);
});

test('a short link is known by its address', () => {
  for (const url of ['/s/x7kq2mz', '/s/X7KQ2MZ/', '/s/x7kq2mz?fbclid=1']) assert.equal(shortCodeInUrl(SITE + url), 'x7kq2mz', url);
  for (const url of [null, '', `${SITE}/shop/x7kq2mz`, `${SITE}/s/`, `${SITE}/s/x7kq2mz/more`, 'https://example.com/s/x7kq2mz', 'afoma://s/x7kq2mz']) assert.equal(shortCodeInUrl(url), null, String(url));
});

test('opening a short link: goes to the page, remembers the affiliate, and counts once', async () => {
  short = { path: '/product/mug', affiliateCode: 'NGOZI' };
  const [page, again] = await Promise.all([fullLink(`${SITE}/s/x7kq2ma`), fullLink(`${SITE}/s/x7kq2ma`)]);
  assert.deepEqual([page, again], [`${SITE}/product/mug?ref=NGOZI`, `${SITE}/product/mug?ref=NGOZI`]);
  assert.equal(sent.length, 1);
  await rememberAffiliateFromUrl(page);
  assert.equal((await loadAffiliate())?.code, 'NGOZI');
});

test('a short link of an affiliate who lost their approval, an unknown one, and any other link', async () => {
  short = { path: '/shop/ada', affiliateCode: null };
  assert.equal(await fullLink(`${SITE}/s/x7kq2mb`), `${SITE}/shop/ada`);
  short = undefined;
  assert.equal(await fullLink(`${SITE}/s/x7kq2mc`), null);
  assert.equal(await fullLink('afoma://cart'), 'afoma://cart');
  assert.equal(await fullLink(null), null);
  assert.equal(sent.length, 2);
});

test('sharing: affiliates share their short link, everyone else the address', async () => {
  const page = `${SITE}/product/mug`;
  short = { code: 'x7kq2mz', clicks: 2 };
  assert.equal(await linkToShare(page, true), `${SITE}/s/x7kq2mz`);
  assert.deepEqual(sent[0], { method: 'post', url: '/affiliates/me/short-links', body: { path: '/product/mug' } });
  assert.equal(await linkToShare(page), page);
  assert.equal(sent.length, 1);
  assert.deepEqual(await fetchShortLink(`${page}?ref=BOLA#top`), { link: `${SITE}/s/x7kq2mz`, clicks: 2 });
});

test("sharing: not approved shares the address; when it can't be made, that is said", async () => {
  const page = `${SITE}/product/mug`;
  refusal = { status: 403, data: { code: 'AFFILIATE_NOT_APPROVED' } };
  assert.equal(await linkToShare(page, true), page);
  refusal = undefined;
  down = true;
  await assert.rejects(linkToShare(page, true));
});
