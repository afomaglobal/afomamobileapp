import { colors } from '../../../../design-system';

/**
 * Homepage hero carousel, promo banner and product rails: the same rules as the website's admin
 * (lib/homeMediaSpecs.js). The backend (utils/homeMedia.js) enforces the image sizes on upload.
 */

export type HomeImageKind = 'hero' | 'hero-mobile' | 'banner-desktop' | 'banner-mobile';

export interface HomeImageSpec {
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
  ratio: string;
  /** Crop shape offered by the photo picker. */
  aspect: [number, number];
}

export const HOME_IMAGE_SPECS: Record<HomeImageKind, HomeImageSpec> = {
  hero: { width: 1600, height: 800, minWidth: 1200, minHeight: 600, ratio: '2:1', aspect: [2, 1] },
  'hero-mobile': { width: 1200, height: 800, minWidth: 900, minHeight: 600, ratio: '3:2', aspect: [3, 2] },
  'banner-desktop': { width: 1600, height: 400, minWidth: 1200, minHeight: 300, ratio: '4:1', aspect: [4, 1] },
  'banner-mobile': { width: 800, height: 500, minWidth: 640, minHeight: 400, ratio: '16:10', aspect: [16, 10] },
};

export const HOME_IMAGE_MAX_MB = 5;
export const MAX_HERO_SLIDES = 5;
export const HOME_TEXT_LIMITS = { alt: 150, href: 300, buttonLabel: 30 } as const;

/**
 * Colours an admin can give a slide's button (same keys as the backend's HERO_BUTTON_COLORS and the
 * website). Each keeps its text readable; an unknown key shows as AFOMA blue.
 */
export const HERO_BUTTON_COLORS = [
  { key: 'blue', label: 'AFOMA blue', background: colors.primary, text: colors.textInverse },
  { key: 'navy', label: 'Navy', background: colors.textPrimary, text: colors.textInverse },
  { key: 'orange', label: 'Orange', background: colors.sale, text: colors.textInverse },
  { key: 'white', label: 'White', background: colors.surfaceWhite, text: colors.textPrimary },
] as const;

export type HeroButtonColor = (typeof HERO_BUTTON_COLORS)[number]['key'];

export function heroButtonColors(key: string) {
  return HERO_BUTTON_COLORS.find((c) => c.key === key) ?? HERO_BUTTON_COLORS[0];
}

/** Banner link: a page on the site (/…), an anchor (#…) or an https:// address. */
export function isValidBannerHref(value: string): boolean {
  const v = value.trim();
  if (!v) return true;
  if (v.startsWith('#')) return v.length > 1;
  if (v.startsWith('/')) return !v.startsWith('//');
  return /^https:\/\/[^\s]+\.[^\s]+/i.test(v);
}

export interface HeroSlideButton {
  enabled: boolean;
  label: string;
  /** A page on the site (/…) or an https:// address. */
  href: string;
  color: HeroButtonColor;
}

/** A homepage slide: a picture only, plus an optional button (no words on the banner). */
export interface HeroSlide {
  id: string;
  image: string;
  /** Picture for phones; empty = the desktop one. Always sent, so the server knows it was removed. */
  imageMobile: string;
  imageAlt: string;
  /** Always sent, so the server knows it was switched off or changed. */
  button: HeroSlideButton;
  enabled: boolean;
}

export const EMPTY_HERO_BUTTON: HeroSlideButton = { enabled: false, label: '', href: '', color: 'blue' };

export function newHeroSlideId(): string {
  return `slide-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function newHeroSlide(): HeroSlide {
  return { id: newHeroSlideId(), image: '', imageMobile: '', imageAlt: '', button: { ...EMPTY_HERO_BUTTON }, enabled: true };
}

/** The slides the website homepage shows while nothing is saved (its built-in set). */
export const BUILT_IN_HERO_SLIDES: HeroSlide[] = [
  {
    id: 'discover',
    image: '/assets/homepage/IMG_6600.JPG.jpeg',
    imageMobile: '',
    imageAlt: 'Smiling woman shopping online on her phone with shopping bags beside her',
    button: { ...EMPTY_HERO_BUTTON },
    enabled: true,
  },
  {
    id: 'gifts',
    image: '/assets/homepage/IMG_6599.JPG.jpeg',
    imageMobile: '',
    imageAlt:
      'Gifts from Nigerian small businesses: jewelry, Ankara bags and fashion, candles, soap, food and beauty services',
    button: { ...EMPTY_HERO_BUTTON },
    enabled: true,
  },
  {
    id: 'sell',
    image: '/assets/homepage/IMG_6598.JPG.jpeg',
    imageMobile: '',
    imageAlt: 'Three Nigerian small business owners: a fashion designer, a caterer and a beauty professional',
    button: { ...EMPTY_HERO_BUTTON },
    enabled: true,
  },
];

function normalizeButton(raw: unknown): HeroSlideButton {
  const b = (raw ?? {}) as Record<string, unknown>;
  return {
    enabled: b.enabled === true,
    label: typeof b.label === 'string' ? b.label : '',
    href: typeof b.href === 'string' ? b.href : '',
    color: HERO_BUTTON_COLORS.some((c) => c.key === b.color) ? (b.color as HeroButtonColor) : 'blue',
  };
}

/** Saved slides as this screen edits them. Older slides' title, text and panel colour are dropped. */
export function normalizeHeroSlides(content: unknown): HeroSlide[] {
  const slides = (content as { slides?: unknown })?.slides;
  if (!Array.isArray(slides)) return [];
  return slides.slice(0, MAX_HERO_SLIDES).map((raw) => {
    const s = (raw ?? {}) as Record<string, unknown>;
    return {
      id: typeof s.id === 'string' && s.id ? s.id : newHeroSlideId(),
      image: typeof s.image === 'string' ? s.image : '',
      imageMobile: typeof s.imageMobile === 'string' ? s.imageMobile : '',
      imageAlt: typeof s.imageAlt === 'string' ? s.imageAlt : '',
      button: normalizeButton(s.button),
      enabled: s.enabled !== false,
    };
  });
}

export type HeroSlideProblem = 'image' | 'imageAlt' | 'buttonLabel' | 'buttonHref';

/** What still needs fixing before save; hidden slides need nothing. */
export function heroSlideProblems(slide: HeroSlide): HeroSlideProblem[] {
  const problems: HeroSlideProblem[] = [];
  if (!slide.enabled) return problems;
  if (!slide.image) problems.push('image');
  if (!slide.imageAlt.trim()) problems.push('imageAlt');
  if (slide.button.enabled) {
    if (!slide.button.label.trim()) problems.push('buttonLabel');
    if (!slide.button.href.trim() || !isValidBannerHref(slide.button.href)) problems.push('buttonHref');
  }
  return problems;
}

export interface PromoBanner {
  enabled: boolean;
  imageDesktop: string;
  imageMobile: string;
  alt: string;
  href: string;
}

export const EMPTY_PROMO_BANNER: PromoBanner = {
  enabled: false,
  imageDesktop: '',
  imageMobile: '',
  alt: '',
  href: '',
};

export function normalizePromoBanner(content: unknown): PromoBanner {
  const c = (content ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    enabled: c.enabled === true,
    imageDesktop: str(c.imageDesktop),
    imageMobile: str(c.imageMobile),
    alt: str(c.alt),
    href: str(c.href),
  };
}

export type PromoBannerProblem = 'href' | 'imageDesktop' | 'alt';

export function promoBannerProblems(banner: PromoBanner): PromoBannerProblem[] {
  const problems: PromoBannerProblem[] = [];
  if (!isValidBannerHref(banner.href)) problems.push('href');
  if (banner.enabled) {
    if (!banner.imageDesktop) problems.push('imageDesktop');
    if (!banner.alt.trim()) problems.push('alt');
  }
  return problems;
}

export type HomeCollectionType = 'home-trending' | 'home-team-picks' | 'home-banner-picks';

export const HOME_COLLECTION_CONFIG: Record<
  HomeCollectionType,
  { title: string; description: string; max: number; emptyNote?: string }
> = {
  'home-trending': {
    title: 'Trending Now',
    description: 'Products shown in the homepage "Trending Now" rail, in this order.',
    max: 12,
  },
  'home-team-picks': {
    title: 'AFOMA Team Picks',
    description: 'Hand-selected products shown in the homepage "AFOMA Team Picks" band, in this order.',
    max: 8,
  },
  'home-banner-picks': {
    title: 'Beside the banner',
    description:
      'Two products shown next to the website homepage banner on computers, and just under it on phones, with a "Featured" label. Pick products that aren\'t in Trending Now, so buyers see something new.',
    max: 2,
    emptyNote: 'with none, the banner uses the full width.',
  },
};

/** Saved product ids, in order (accepts ["id"], [{_id}] or {productIds: [...]}). */
export function parseCollectionIds(content: unknown): string[] {
  let raw: unknown = content;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (raw && !Array.isArray(raw) && Array.isArray((raw as { productIds?: unknown }).productIds)) {
    raw = (raw as { productIds: unknown[] }).productIds;
  }
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => String((x as { _id?: string })?._id ?? x ?? ''))
    .filter((id) => id && id !== 'undefined' && id !== 'null');
}
