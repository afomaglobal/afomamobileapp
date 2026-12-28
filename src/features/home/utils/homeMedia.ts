import type { ShoppingStackParamList } from '../../../app/navigation/types';
import type { HomeMediaResponse } from '../../../services/api/settingsApi';
import { getStorefrontBaseUrl } from '../../../utils/storefrontUrl';
import { BUILT_IN_HERO_SLIDES, MAX_HERO_SLIDES } from '../../admin/home-content/utils/homeMediaSpecs';
import { resolveCategoryImageUri } from '../../categories/utils/categoryImageUri';

export interface HomeHeroSlide {
  id: string;
  /** Wide picture (2:1), also used on phones when there is no phone picture. */
  image: string;
  imageMobile?: string;
  imageAlt: string;
  button?: { label: string; href: string; color: string };
}

export interface HomeBanner {
  imageDesktop: string;
  imageMobile?: string;
  alt: string;
  href?: string;
}

export interface HomeMedia {
  slides: HomeHeroSlide[];
  banner: HomeBanner | null;
}

/** The website's own slides, which it shows while the admin has saved none. */
const builtInSlides = (): HomeHeroSlide[] =>
  BUILT_IN_HERO_SLIDES.map(({ id, image, imageAlt }) => ({
    id,
    image: resolveCategoryImageUri(image)!,
    imageAlt,
  }));

/** What the home screen shows for an answer of GET /settings/public/home-media (null: it failed). */
export function toHomeMedia(data: HomeMediaResponse | null | undefined): HomeMedia {
  const slides: HomeHeroSlide[] = [];
  for (const slide of Array.isArray(data?.hero?.slides) ? data.hero.slides : []) {
    const image = resolveCategoryImageUri(slide?.image);
    if (!image) continue;
    slides.push({
      id: slide.id || `slide-${slides.length + 1}`,
      image,
      imageMobile: resolveCategoryImageUri(slide.imageMobile),
      imageAlt: slide.imageAlt?.trim() ?? '',
      button:
        slide.button?.label && slide.button.href
          ? { label: slide.button.label, href: slide.button.href, color: slide.button.color ?? 'blue' }
          : undefined,
    });
  }

  const imageDesktop = resolveCategoryImageUri(data?.banner?.imageDesktop);
  return {
    slides: slides.length ? slides.slice(0, MAX_HERO_SLIDES) : builtInSlides(),
    banner: imageDesktop
      ? {
          imageDesktop,
          imageMobile: resolveCategoryImageUri(data?.banner?.imageMobile),
          alt: data?.banner?.alt?.trim() ?? '',
          href: data?.banner?.href?.trim() || undefined,
        }
      : null,
  };
}

export type HomeLinkTarget =
  | { screen: 'ProductDetail'; params: ShoppingStackParamList['ProductDetail'] }
  | { screen: 'SellerShop'; params: ShoppingStackParamList['SellerShop'] }
  | { screen: 'ProductListing'; params: ShoppingStackParamList['ProductListing'] }
  /** A part of the home page, e.g. "trending-now". */
  | { section: string; url: string }
  | { url: string };

/**
 * Where a banner link goes. Admins write links for the website: pages the app has too open in the
 * app, anything else opens in the browser.
 */
export function homeLinkTarget(href: string): HomeLinkTarget {
  const site = getStorefrontBaseUrl();
  const link = href.trim();
  const url = /^https?:\/\//i.test(link) ? link : `${site}${link.startsWith('/') ? '' : '/'}${link}`;
  const [, origin, path, hash] = /^(https?:\/\/[^/?#]+)([^?#]*)[^#]*#?(.*)$/i.exec(url) ?? [];
  if (!origin || origin.toLowerCase() !== site.toLowerCase()) return { url };

  const parts = path.split('/').filter(Boolean);
  if (parts.length === 0 && hash) return { section: hash, url };
  if (parts.length === 1 && parts[0] === 'new-arrivals') {
    return { screen: 'ProductListing', params: { title: 'New Arrivals', listingSource: 'newArrival' } };
  }
  if (parts.length === 1 && parts[0] === 'best-sellers') {
    return { screen: 'ProductListing', params: { title: 'Best Sellers', listingSource: 'best' } };
  }
  if (parts.length === 2 && (parts[0] === 'product' || parts[0] === 'shop')) {
    let slug = parts[1];
    try {
      slug = decodeURIComponent(slug);
    } catch {
      // Not percent-encoded: use it as written.
    }
    return parts[0] === 'product'
      ? { screen: 'ProductDetail', params: { slug } }
      : { screen: 'SellerShop', params: { slug } };
  }
  return { url };
}
