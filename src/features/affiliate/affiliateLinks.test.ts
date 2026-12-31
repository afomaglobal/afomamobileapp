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
const { fetchAffiliateLinks, fetchShortLink, withCoupon } = require('./api/affiliateApi') as typeof import('./api/affiliateApi');
const { affiliateCodeInUrl, affiliateOrderPlaced, affiliateUrl, couponInUrl, forgetLinkCoupon, fullLink, offerText, loadAffiliate, loadLinkCoupons, shopCouponUrl, loadAffiliateForSignUp, lookUpAffiliate, rememberAffiliateFromUrl, shortCodeInUrl } =
  require('./utils/affiliateLink') as typeof import('./utils/affiliateLink');

const { promptProductShare } = require('../products/utils/shareProduct') as typeof import('../products/utils/shareProduct');
const { onAffiliateShare } = require('./utils/affiliateShare') as typeof import('./utils/affiliateShare');
const { quoteWithLinkCoupon } = require('../checkout/hooks/useCheckoutQuote') as typeof import('../checkout/hooks/useCheckoutQuote');
const { linkCouponAttempt, nextLinkCoupon } = require('../cart/utils/linkCoupon') as typeof import('../cart/utils/linkCoupon');

const SITE = affiliateUrl('/', 'NGOZI')!.replace('/?ref=NGOZI', '');
const SAVE5 = { code: 'SAVE5', couponType: 'percentage', discountAmount: 5, currency: 'NGN', minimumCartAmount: 0 };
const ADA10 = { ...SAVE5, code: 'ADA10', discountAmount: 10, shop: { _id: 's1', name: 'Ada Crafts' } };
const OFFERS: Record<string, unknown> = { SAVE5, ADA10 };
const CODES: Record<string, string> = { NGOZI: 'Ngozi', BOLA: 'Bola' };
let sent: Array<{ method?: string; url?: string; body?: unknown }> = [];
let down = false;
let short: unknown;
let refusal: { status: number; data: unknown } | undefined;
apiClient.interceptors.request.clear(); // reads the phone's sign-in
apiClient.defaults.adapter = async (config) => {
  sent.push({ method: config.method, url: config.url, body: config.data && JSON.parse(String(config.data)) });
  const code = config.url?.match(/^\/affiliates\/code\/(.+)$/)?.[1];
  const coupon = config.url?.match(/^\/affiliates\/coupon\/(.+)$/)?.[1];
  const answer = coupon && !down
    ? { status: OFFERS[coupon] ? 200 : 404, data: OFFERS[coupon] ?? {} }
    : config.url === '/checkout/quote'
    ? sent.at(-1)?.body && (sent.at(-1)!.body as { couponCode?: string }).couponCode === 'OLD'
      ? { status: 400, data: { error: 'Coupon has expired.', code: 'COUPON_EXPIRED' } }
      : { status: 200, data: { quoteId: 'q1' } }
    : down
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
  for (const url of ['/s/x7kq2mz', '/s/X7KQ2MZ/', '/s/x7kq2mz?fbclid=1', '/s/x7kq2mz/SAVE5', '/s/x7kq2mz/Save-5/?fbclid=1']) assert.equal(shortCodeInUrl(SITE + url), 'x7kq2mz', url);
  for (const url of [null, '', `${SITE}/shop/x7kq2mz`, `${SITE}/s/`, `${SITE}/s/x7kq2mz/SAVE5/more`, `${SITE}/s/x7kq2mz/a%b`, 'https://example.com/s/x7kq2mz', 'afoma://s/x7kq2mz']) assert.equal(shortCodeInUrl(url), null, String(url));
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

test('sharing: affiliates and sellers get their own sheet, everyone else shares the address and nothing is asked', () => {
  const page = `${SITE}/product/mug`;
  const opened: unknown[] = [];
  const stop = onAffiliateShare((share) => opened.push(share));
  promptProductShare({ title: 'Mug', url: page });
  assert.deepEqual(opened, []);
  promptProductShare({ title: 'Mug', url: page, role: 'customer' });
  assert.deepEqual(opened, []);
  promptProductShare({ title: 'Mug', url: page, role: 'affiliate' });
  promptProductShare({ title: 'Mug', url: page, role: 'seller' });
  const share = { heading: 'Share product', title: 'Mug', url: page };
  assert.deepEqual(opened, [share, { ...share, isSeller: true }]);
  stop();
  assert.equal(sent.length, 0);
});

test('the short link and the discounts that can be added to it', async () => {
  short = { code: 'x7kq2mz', clicks: 2, coupons: [SAVE5] };
  const made = await fetchShortLink(`${SITE}/product/mug?ref=BOLA#top`);
  assert.deepEqual(made, { link: `${SITE}/s/x7kq2mz`, clicks: 2, coupons: [SAVE5] });
  assert.deepEqual(sent[0], { method: 'post', url: '/affiliates/me/short-links', body: { path: '/product/mug' } });
  assert.equal(withCoupon(made!.link, 'SAVE5'), `${SITE}/s/x7kq2mz/SAVE5`);
  assert.equal(withCoupon(made!.link, ''), `${SITE}/s/x7kq2mz`);
  assert.equal(affiliateUrl('/shop/ada?coupon=OLD', 'NGOZI', 'SAVE5'), `${SITE}/shop/ada?ref=NGOZI&coupon=SAVE5`);
  assert.equal(offerText({ ...SAVE5, couponType: 'fixed', discountAmount: 500, minimumCartAmount: 10000 }), 'NGN 500 off, from NGN 10,000');
});

test("no short link when not approved; when it can't be made, that is said", async () => {
  refusal = { status: 403, data: { code: 'AFFILIATE_NOT_APPROVED' } };
  assert.equal(await fetchShortLink(`${SITE}/product/mug`), null);
  refusal = undefined;
  down = true;
  await assert.rejects(fetchShortLink(`${SITE}/product/mug`));
});

test('opening a link with a discount: it is remembered with the affiliate, and the last link wins', async () => {
  short = { path: '/product/mug', affiliateCode: 'NGOZI' };
  const page = await fullLink(`${SITE}/s/x7kq2md/SAVE5`);
  assert.equal(page, `${SITE}/product/mug?ref=NGOZI&coupon=SAVE5`);
  assert.equal(couponInUrl(page), 'SAVE5');
  assert.deepEqual(await rememberAffiliateFromUrl(page), SAVE5);
  assert.equal((await loadAffiliate())?.coupon, 'SAVE5');
  await rememberAffiliateFromUrl(`${SITE}/?ref=NGOZI`);
  assert.equal((await loadAffiliate())?.coupon, 'SAVE5', 'a plain link of the same affiliate keeps it');
  await rememberAffiliateFromUrl(`${SITE}/?ref=BOLA`);
  assert.deepEqual(await loadAffiliate(), { code: 'BOLA', firstName: 'Bola' });
});

test("a coupon that doesn't work promises nothing; a removed one isn't tried again", async () => {
  assert.equal(await rememberAffiliateFromUrl(`${SITE}/?ref=NGOZI&coupon=OLD`), null);
  assert.deepEqual(await loadAffiliate(), { code: 'NGOZI', firstName: 'Ngozi' });
  await rememberAffiliateFromUrl(`${SITE}/?ref=NGOZI&coupon=SAVE5`);
  await forgetLinkCoupon('MINE');
  assert.equal((await loadAffiliate())?.coupon, 'SAVE5');
  await forgetLinkCoupon('SAVE5');
  assert.deepEqual(await loadAffiliate(), { code: 'NGOZI', firstName: 'Ngozi' });
});

test('the cart tries the coupon once for every change', () => {
  const cart = (fields = {}) => ({ p1: { orderQuantiy: 1, totalAmount: 20, productData: { _id: 'p1', ...fields } } }) as unknown as Parameters<typeof linkCouponAttempt>[0];
  assert.equal(linkCouponAttempt(cart(), 'SAVE5'), linkCouponAttempt(cart(), 'SAVE5'));
  assert.notEqual(linkCouponAttempt(cart(), 'SAVE5'), linkCouponAttempt({ ...cart(), p2: cart().p1 }, 'SAVE5'));
  for (const [lines, coupon] of [[cart(), undefined], [{}, 'SAVE5']] as const) assert.equal(linkCouponAttempt(lines, coupon), null);
});

test('checkout uses the coupon of the link, never over the buyer\'s own, and goes on when it is refused', async () => {
  const request = { lines: [], shipping: [], buyer: {} };
  const asked = async (own?: string, ...links: string[]) => {
    sent = [];
    const { status } = await quoteWithLinkCoupon({ ...request, couponCode: own }, links);
    return [status, ...sent.map((r) => (r.body as { couponCode?: string }).couponCode)];
  };
  assert.deepEqual(await asked(undefined, 'SAVE5'), ['ready', 'SAVE5']);
  assert.deepEqual(await asked('MINE', 'SAVE5'), ['ready', 'MINE']);
  assert.deepEqual(await asked(undefined, 'OLD'), ['ready', 'OLD', undefined]);
  assert.deepEqual(await asked('OLD', 'SAVE5'), ['error', 'OLD']);
  assert.deepEqual(await asked('OLD', 'OLD'), ['ready', 'OLD', undefined]);
  assert.deepEqual(await asked(undefined, 'OLD', 'SAVE5'), ['ready', 'OLD', 'SAVE5'], 'the next link');
  assert.deepEqual(await asked('OLD', 'SAVE5', 'OLD'), ['ready', 'OLD', 'SAVE5']);
  assert.deepEqual(await asked(), ['ready', undefined]);
});

test('one order per opening; a shop they bring still counts after it', async () => {
  await affiliateOrderPlaced();
  assert.equal(await loadAffiliateForSignUp(), null, 'no link, nothing to remember');
  await rememberAffiliateFromUrl(`${SITE}/?ref=NGOZI&coupon=SAVE5`);
  await affiliateOrderPlaced();
  assert.equal(await loadAffiliate(), null);
  assert.deepEqual(await loadAffiliateForSignUp(), { code: 'NGOZI', firstName: 'Ngozi' });
  await rememberAffiliateFromUrl(`${SITE}/?ref=NGOZI`);
  assert.deepEqual(await loadAffiliate(), { code: 'NGOZI', firstName: 'Ngozi' }, 'opened again: the next order counts, without the old discount');
});

const cartOf = (...sellers: string[]) =>
  Object.fromEntries(sellers.map((_id, i) => [`p${i}`, { orderQuantiy: 1, totalAmount: 20, productData: { _id: `p${i}`, seller: { _id } } }])) as unknown as Parameters<typeof loadLinkCoupons>[0];

test("a seller's link: the discount is kept for a cart with their items, and no affiliate is made of it", async () => {
  const link = shopCouponUrl('/product/mug', 'ADA10');
  assert.equal(link, `${SITE}/product/mug?coupon=ADA10`);
  assert.equal(shopCouponUrl(`${SITE}/shop/ada?ref=NGOZI&color=red&coupon=OLD#top`, 'ADA10'), `${SITE}/shop/ada?color=red&coupon=ADA10`);
  assert.deepEqual(await rememberAffiliateFromUrl(link), ADA10);
  assert.equal(offerText({ ...ADA10, minimumCartAmount: 5000 }), '10% off at Ada Crafts, from NGN 5,000');
  assert.equal(await loadAffiliate(), null);
  assert.deepEqual([await loadLinkCoupons(cartOf('s2', 's1')), await loadLinkCoupons(cartOf('s2')), await loadLinkCoupons({})], [['ADA10'], [], []]);
  assert.equal(await rememberAffiliateFromUrl(`${SITE}/shop/ada?coupon=SAVE5`), null, "an affiliate's coupon needs their code");
  assert.equal(await rememberAffiliateFromUrl(`${SITE}/shop/ada?coupon=OLD`), null);
  assert.deepEqual(await loadLinkCoupons(cartOf('s1')), ['ADA10'], 'still there');
});

test('two links: the last opened first, the next when one is refused, each once for a cart', async () => {
  await rememberAffiliateFromUrl(`${SITE}/?ref=NGOZI&coupon=SAVE5`);
  await new Promise((done) => setTimeout(done, 5));
  await rememberAffiliateFromUrl(`${SITE}/shop/ada?coupon=ADA10`);
  const cart = cartOf('s1');
  const coupons = await loadLinkCoupons(cart);
  assert.deepEqual(coupons, ['ADA10', 'SAVE5']);
  const one = nextLinkCoupon(cart, coupons, []);
  const two = nextLinkCoupon(cart, coupons, one.attempts);
  assert.deepEqual([one.coupon, two.coupon, nextLinkCoupon(cart, coupons, two.attempts).coupon], ['ADA10', 'SAVE5', undefined]);
  assert.equal(nextLinkCoupon(cartOf('s1', 's1'), coupons, two.attempts).coupon, 'ADA10', 'the cart changed');
  await forgetLinkCoupon('ADA10');
  assert.deepEqual([await loadLinkCoupons(cart), nextLinkCoupon(cart, ['SAVE5'], one.attempts).coupon], [['SAVE5'], 'SAVE5']);
  await affiliateOrderPlaced();
  assert.deepEqual(await loadLinkCoupons(cart), []);
});
