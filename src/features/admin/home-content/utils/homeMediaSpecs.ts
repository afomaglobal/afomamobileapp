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
  hero: { width: 1600, height: 1000, minWidth: 1200, minHeight: 750, ratio: '16:10', aspect: [16, 10] },
  'hero-mobile': { width: 1200, height: 750, minWidth: 800, minHeight: 500, ratio: '16:10', aspect: [16, 10] },
  'banner-desktop': { width: 1600, height: 400, minWidth: 1200, minHeight: 300, ratio: '4:1', aspect: [4, 1] },
  'banner-mobile': { width: 800, height: 500, minWidth: 640, minHeight: 400, ratio: '16:10', aspect: [16, 10] },
};

export const HOME_IMAGE_MAX_MB = 5;
export const MAX_HERO_SLIDES = 5;
export const HOME_TEXT_LIMITS = { title: 80, body: 200, alt: 150, href: 300 } as const;

/** Text panel colours: three presets (same keys as the backend) or a custom "#RRGGBB". */
export const HERO_PANELS = [
  { key: 'blue', label: 'AFOMA indigo', hex: colors.primary },
  { key: 'navy', label: 'Charcoal', hex: colors.textPrimary },
  { key: 'orange', label: 'Terracotta', hex: colors.sale },
] as const;

export const DEFAULT_CUSTOM_PANEL = '#0F766E';
export const MIN_PANEL_CONTRAST = 4.5;

export function isHexColor(value: unknown): value is string {
  return /^#[0-9a-f]{6}$/i.test(String(value ?? '').trim());
}

/** Contrast ratio of white text on this colour (1 to 21). */
export function contrastWithWhite(hex: string): number {
  const n = parseInt(hex.trim().slice(1), 16);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return 1.05 / (lum + 0.05);
}

export function isReadablePanel(hex: string): boolean {
  return isHexColor(hex) && contrastWithWhite(hex) >= MIN_PANEL_CONTRAST;
}

/** The colour to paint while editing: a custom colour as typed, else the preset. */
export function editingPanelHex(value: string): string {
  if (isHexColor(value)) return value;
  return HERO_PANELS.find((p) => p.key === value)?.hex ?? HERO_PANELS[0].hex;
}

/** Banner link: a page on the site (/…), an anchor (#…) or an https:// address. */
export function isValidBannerHref(value: string): boolean {
  const v = value.trim();
  if (!v) return true;
  if (v.startsWith('#')) return v.length > 1;
  if (v.startsWith('/')) return !v.startsWith('//');
  return /^https:\/\/[^\s]+\.[^\s]+/i.test(v);
}

export interface HeroSlide {
  id: string;
  title: string;
  body: string;
  image: string;
  /** Picture for phones; empty = the desktop one. Always sent, so the server knows it was removed. */
  imageMobile: string;
  imageAlt: string;
  /** Preset key or custom "#RRGGBB". */
  panel: string;
  enabled: boolean;
}

export function newHeroSlideId(): string {
  return `slide-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** The slides the website homepage shows while nothing is saved (its built-in set). */
export const BUILT_IN_HERO_SLIDES: HeroSlide[] = [
  {
    id: 'discover',
    title: 'Discover. Shop. Support Small Businesses.',
    body: 'Discover unique products and services from small businesses across Nigeria.',
    image: '/assets/homepage/IMG_6600.JPG.jpeg',
    imageMobile: '',
    imageAlt: 'Smiling woman shopping online on her phone with shopping bags beside her',
    panel: 'blue',
    enabled: true,
  },
  {
    id: 'gifts',
    title: 'Find Something Special. Support Small Businesses.',
    body: 'Explore unique gifts, handmade products and beautiful finds from small businesses across Nigeria.',
    image: '/assets/homepage/IMG_6599.JPG.jpeg',
    imageMobile: '',
    imageAlt:
      'Gifts from Nigerian small businesses: jewelry, Ankara bags and fashion, candles, soap, food and beauty services',
    panel: 'blue',
    enabled: true,
  },
  {
    id: 'sell',
    title: 'Your Business Deserves to Be Seen.',
    body: 'Bring your products and services online with AFOMA. Reach more customers and grow your business.',
    image: '/assets/homepage/IMG_6598.JPG.jpeg',
    imageMobile: '',
    imageAlt: 'Three Nigerian small business owners: a fashion designer, a caterer and a beauty professional',
    panel: 'blue',
    enabled: true,
  },
];

function panelKey(value: unknown): string {
  if (HERO_PANELS.some((p) => p.key === value)) return value as string;
  if (isHexColor(value)) return value.toUpperCase();
  return HERO_PANELS[0].key;
}

export function normalizeHeroSlides(content: unknown): HeroSlide[] {
  const slides = (content as { slides?: unknown })?.slides;
  if (!Array.isArray(slides)) return [];
  return slides.slice(0, MAX_HERO_SLIDES).map((raw) => {
    const s = (raw ?? {}) as Record<string, unknown>;
    return {
      id: typeof s.id === 'string' && s.id ? s.id : newHeroSlideId(),
      title: typeof s.title === 'string' ? s.title : '',
      body: typeof s.body === 'string' ? s.body : '',
      image: typeof s.image === 'string' ? s.image : '',
      imageMobile: typeof s.imageMobile === 'string' ? s.imageMobile : '',
      imageAlt: typeof s.imageAlt === 'string' ? s.imageAlt : '',
      panel: panelKey(s.panel),
      enabled: s.enabled !== false,
    };
  });
}

export type HeroSlideProblem = 'panel' | 'title' | 'image' | 'imageAlt';

/** What still needs fixing before save; hidden slides only need a readable colour. */
export function heroSlideProblems(slide: HeroSlide): HeroSlideProblem[] {
  const problems: HeroSlideProblem[] = [];
  if (isHexColor(slide.panel) && !isReadablePanel(slide.panel)) problems.push('panel');
  if (!slide.enabled) return problems;
  if (!slide.title.trim()) problems.push('title');
  if (!slide.image) problems.push('image');
  if (!slide.imageAlt.trim()) problems.push('imageAlt');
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

export type HomeCollectionType = 'home-trending' | 'home-team-picks';

export const HOME_COLLECTION_CONFIG: Record<
  HomeCollectionType,
  { title: string; description: string; max: number }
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
