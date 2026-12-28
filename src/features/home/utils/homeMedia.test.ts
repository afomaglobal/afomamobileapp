import '../../../testing/nativeStub';

import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.EXPO_PUBLIC_STOREFRONT_URL = 'https://shop.test';
// Loaded after the address is set, which is read once.
const load = () => import('./homeMedia');

test('the admin slides are shown, with the phone picture and the button', async () => {
  const { toHomeMedia } = await load();
  const { slides, banner } = toHomeMedia({
    hero: {
      slides: [
        { id: 'a', image: 'https://api.test/a.webp', imageMobile: 'https://api.test/a-m.webp', imageAlt: 'Christmas', button: null },
        { id: 'b', image: '/assets/b.jpg', imageMobile: null, button: { label: 'Shop Now', href: '/new-arrivals', color: 'white' } },
        { id: 'c', image: '' },
      ],
    },
    banner: null,
  });
  assert.deepEqual(slides.map((s) => s.id), ['a', 'b']);
  assert.equal(slides[0].imageMobile, 'https://api.test/a-m.webp');
  assert.equal(slides[0].button, undefined);
  assert.equal(slides[1].image, 'https://shop.test/assets/b.jpg');
  assert.equal(slides[1].button?.label, 'Shop Now');
  assert.equal(banner, null);
});

test('nothing saved, or no answer: the website\'s own slides', async () => {
  const { toHomeMedia } = await load();
  for (const answer of [null, { hero: null, banner: null }, { hero: { slides: [] } }]) {
    const { slides } = toHomeMedia(answer);
    assert.equal(slides.length, 3);
    assert.match(slides[0].image, /^https:\/\/shop\.test\/assets\/homepage\//);
  }
});

test('promo banner', async () => {
  const { toHomeMedia } = await load();
  assert.deepEqual(toHomeMedia({ banner: { imageDesktop: '/b.webp', imageMobile: null, alt: 'Sale', href: null } }).banner, {
    imageDesktop: 'https://shop.test/b.webp',
    imageMobile: undefined,
    alt: 'Sale',
    href: undefined,
  });
});

test('links to pages the app has open in the app; the rest in the browser', async () => {
  const { homeLinkTarget } = await load();
  assert.deepEqual(homeLinkTarget('/product/red%20bag?x=1'), { screen: 'ProductDetail', params: { slug: 'red bag' } });
  assert.deepEqual(homeLinkTarget('https://shop.test/shop/ada/'), { screen: 'SellerShop', params: { slug: 'ada' } });
  assert.equal((homeLinkTarget('/new-arrivals') as { screen: string }).screen, 'ProductListing');
  assert.deepEqual(homeLinkTarget('#trending-now'), { section: 'trending-now', url: 'https://shop.test/#trending-now' });
  assert.deepEqual(homeLinkTarget('https://shop.test/#trending-now'), { section: 'trending-now', url: 'https://shop.test/#trending-now' });
  assert.deepEqual(homeLinkTarget('/category/bags'), { url: 'https://shop.test/category/bags' });
  assert.deepEqual(homeLinkTarget('https://other.test/product/a'), { url: 'https://other.test/product/a' });
  assert.deepEqual(homeLinkTarget('https://shop.test.evil.test/product/a'), { url: 'https://shop.test.evil.test/product/a' });
});
