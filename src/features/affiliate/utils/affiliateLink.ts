import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '../../../constants/storageKeys';
import { apiClient } from '../../../services/api/client';
import type { CartMap } from '../../../services/types/cart';
import { getStorefrontBaseUrl } from '../../../utils/storefrontUrl';
import { couponDiscountText, couponMinimumText } from '../../coupons/couponList';

/**
 * Affiliate links: any AFOMA page with ?ref=CODE (web: lib/affiliateLink.js). The affiliate is
 * remembered for 30 days, the last link opened wins, and checkout and seller sign-up send the code.
 * One order per opening: after it, sales count again only when a link is opened again.
 * With &coupon=CODE the link also brings one of the affiliate's coupons, which the cart and checkout use by themselves.
 * Sellers' links have only ?coupon=CODE, a coupon for their own shop, and nobody earns on them. It is kept apart, so
 * it takes no sale away from an affiliate.
 */
export interface Affiliate {
  code: string;
  firstName?: string;
  /** The coupon in their link, when it had one that worked. */
  coupon?: string;
}

/** What the coupon in a link gives. */
export interface LinkOffer {
  code: string;
  couponType: string;
  discountAmount: number;
  currency: string;
  minimumCartAmount: number;
  /** A seller's coupon: the shop it works in. */
  shop?: { _id: string; name: string };
}

/** "5% off, from NGN 10,000"; a seller's: "5% off at Ada Crafts, from NGN 10,000" */
export const offerText = (offer: LinkOffer): string =>
  `${couponDiscountText(offer)}${offer.shop ? ` at ${offer.shop.name}` : ''}${Number(offer.minimumCartAmount) ? `, ${couponMinimumText(offer)}` : ''}`;

const DAYS_30 = 30 * 24 * 60 * 60 * 1000;
/** Other things use ?ref= too, so only what looks like a code. */
const CODE = /^[A-Z0-9]{3,20}$/;
const COUPON = /^[A-Za-z0-9-]{3,32}$/;

/** The affiliate code in an opened link, or null. */
export function affiliateCodeInUrl(url: string | null | undefined): string | null {
  const ref = /[?&]ref=([^&#]*)/.exec(url ?? '')?.[1] ?? '';
  const code = ref.trim().toUpperCase();
  return CODE.test(code) ? code : null;
}

/** The coupon in an opened link, or null. */
export function couponInUrl(url: string | null | undefined): string | null {
  const coupon = /[?&]coupon=([^&#]*)/.exec(url ?? '')?.[1] ?? '';
  return COUPON.test(coupon) ? coupon : null;
}

/** null when the coupon doesn't work, or can't be checked now. */
async function lookUpCoupon(coupon: string | null): Promise<LinkOffer | null> {
  if (!coupon) return null;
  try {
    return (await apiClient.get<LinkOffer>(`/affiliates/coupon/${coupon}`)).data;
  } catch {
    return null;
  }
}

/** `unknown` when nobody has this code; neither when it can't be checked now. */
export async function lookUpAffiliate(rawCode: string): Promise<{ affiliate?: Affiliate; unknown?: boolean }> {
  const code = rawCode.trim().toUpperCase();
  if (!CODE.test(code)) return { unknown: true };
  try {
    const { data } = await apiClient.get<Affiliate>(`/affiliates/code/${code}`);
    return { affiliate: { code: data.code, firstName: data.firstName } };
  } catch (error) {
    const failed = error as { statusCode?: number; response?: { status?: number } };
    return (failed.response?.status ?? failed.statusCode) === 404 ? { unknown: true } : {};
  }
}

/** `used`: their order was placed. */
type SavedAffiliate = Affiliate & { until: number; used?: boolean };

const save = (affiliate: SavedAffiliate) =>
  AsyncStorage.setItem(STORAGE_KEYS.affiliateLink, JSON.stringify(affiliate)).catch(() => undefined);

/**
 * Someone opened this link. A code nobody has never replaces a real one.
 * Answers with what the coupon gives, if the link has one that works.
 */
export async function rememberAffiliateFromUrl(url: string | null | undefined): Promise<LinkOffer | null> {
  const code = affiliateCodeInUrl(url);
  if (!code) return rememberShopCoupon(couponInUrl(url));
  const [{ affiliate, unknown }, offer, before] = await Promise.all([lookUpAffiliate(code), lookUpCoupon(couponInUrl(url)), loadAffiliate()]);
  if (unknown) return null;
  // Another link of the same affiliate, without a coupon, doesn't take the discount away.
  const coupon = offer?.code ?? (before?.code === code ? before.coupon : undefined);
  await save({ ...(affiliate ?? { code }), coupon, until: Date.now() + DAYS_30 });
  return offer;
}

/** What is kept of a seller's link; `shop`: its _id. */
interface ShopCoupon {
  coupon: string;
  shop: string;
  until: number;
}

async function loadShopCoupon(): Promise<ShopCoupon | null> {
  try {
    const kept = JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.shopCouponLink)) ?? 'null') as ShopCoupon | null;
    return kept?.coupon && kept.shop && kept.until > Date.now() ? kept : null;
  } catch {
    return null;
  }
}

/** A seller's link was opened. An affiliate's coupon needs their ?ref=. */
async function rememberShopCoupon(coupon: string | null): Promise<LinkOffer | null> {
  const offer = await lookUpCoupon(coupon);
  if (!offer?.shop) return null;
  const kept: ShopCoupon = { coupon: offer.code, shop: offer.shop._id, until: Date.now() + DAYS_30 };
  await AsyncStorage.setItem(STORAGE_KEYS.shopCouponLink, JSON.stringify(kept)).catch(() => undefined);
  return offer;
}

/** The coupons of opened links to try on this cart, the last opened first. A seller's only with an item of theirs. */
export async function loadLinkCoupons(cart: CartMap): Promise<string[]> {
  const [shop, affiliate] = await Promise.all([loadShopCoupon(), loadSaved()]);
  const inCart = shop && Object.values(cart).some((line) => String(line.productData?.seller?._id) === shop.shop);
  return [inCart ? shop : null, affiliate?.used ? null : affiliate]
    .flatMap((link) => (link?.coupon ? [{ coupon: link.coupon, until: link.until }] : []))
    .sort((a, b) => b.until - a.until)
    .map((link) => link.coupon);
}

/** The affiliate whose link was opened last, in the last 30 days; null once an order was placed. */
export async function loadAffiliate(): Promise<Affiliate | null> {
  const saved = await loadSaved();
  return saved && !saved.used ? { code: saved.code, firstName: saved.firstName, ...(saved.coupon ? { coupon: saved.coupon } : {}) } : null;
}

/** For seller sign-up, which an order in between doesn't change: a shop they bring is not a sale. */
export async function loadAffiliateForSignUp(): Promise<Affiliate | null> {
  const saved = await loadSaved();
  return saved && { code: saved.code, firstName: saved.firstName };
}

/** An order was placed: the next one counts only when a link is opened again. */
export async function affiliateOrderPlaced(): Promise<void> {
  const saved = await loadSaved();
  if (saved) await save({ code: saved.code, firstName: saved.firstName, until: saved.until, used: true });
}

async function loadSaved(): Promise<(SavedAffiliate) | null> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.affiliateLink)) ?? 'null') as (SavedAffiliate) | null;
    return saved && CODE.test(saved.code) && saved.until > Date.now() ? saved : null;
  } catch {
    return null;
  }
}

/** The buyer removed this coupon, or it was refused for good: stop trying it. The affiliate stays. */
export async function forgetLinkCoupon(coupon: string | undefined): Promise<void> {
  if (coupon && (await loadShopCoupon())?.coupon === coupon) {
    await AsyncStorage.removeItem(STORAGE_KEYS.shopCouponLink).catch(() => undefined);
  }
  const saved = await loadSaved();
  if (saved?.coupon && saved.coupon === coupon) await save({ ...saved, coupon: undefined });
}

/** This AFOMA page with the affiliate's code (and one of their coupons) on it, or null when it isn't an AFOMA address. */
export function affiliateUrl(address: string, code: string, coupon?: string): string | null {
  const text = address.trim();
  if (!text) return null;
  const site = getStorefrontBaseUrl();
  const hostOf = (url: string) => /^https?:\/\/(?:www\.)?([^/?#]+)/i.exec(url)?.[1]?.toLowerCase();
  const full = text.startsWith('/') ? `${site}${text}` : /^https?:\/\//i.test(text) ? text : `https://${text}`;
  if (hostOf(full) !== hostOf(site)) return null;
  const [, path = '', query = '', hash = ''] = /^https?:\/\/[^/?#]+([^?#]*)(?:\?([^#]*))?(#.*)?$/i.exec(full) ?? [];
  const kept = query.split('&').filter((part) => part && !/^(ref|coupon)=/.test(part));
  return `${site}${path || '/'}?${[...kept, `ref=${code}`, ...(coupon ? [`coupon=${coupon}`] : [])].join('&')}${hash}`;
}

/** A seller's link: this AFOMA page (its address or path) with their coupon on it, and nobody's code. */
export function shopCouponUrl(address: string, coupon: string): string {
  const [page, query = ''] = (address.startsWith('/') ? `${getStorefrontBaseUrl()}${address}` : address).split('#')[0].split('?');
  const kept = query.split('&').filter((part) => part && !/^(ref|coupon)=/.test(part));
  return `${page}?${[...kept, `coupon=${coupon}`].join('&')}`;
}

const SHORT_LINK = /^https?:\/\/(?:www\.)?([^/?#]+)\/s\/([2-9a-z]{7})(?:\/([a-z0-9-]{3,32}))?\/?(?:[?#].*)?$/i;

/** The code of a short link (…/s/x7kq2mz, or …/s/x7kq2mz/SAVE5 with a coupon), or null. */
export function shortCodeInUrl(url: string | null | undefined): string | null {
  const [, host, code] = SHORT_LINK.exec(url ?? '') ?? [];
  const site = getStorefrontBaseUrl().replace(/^https?:\/\/(?:www\.)?/i, '');
  return code && host.toLowerCase() === site.toLowerCase() ? code.toLowerCase() : null;
}

/** The last one opened: navigation and the affiliate memory both ask, and it counts as one opening. */
let opening: { url: string; at: number; full: Promise<string | null> } | null = null;

/** Where a short link goes, with ?ref=CODE and its coupon; any other link as it is; null when it leads nowhere or can't be asked. */
export function fullLink(url: string | null | undefined): Promise<string | null> {
  const code = shortCodeInUrl(url);
  if (!code) return Promise.resolve(url ?? null);
  const coupon = SHORT_LINK.exec(url!)?.[3];
  if (!opening || opening.url !== url || Date.now() - opening.at > 3000) {
    const full = apiClient
      .get<{ path: string; affiliateCode: string | null }>(`/affiliates/short/${code}`, { params: { count: 1 } })
      .then(({ data }) => `${getStorefrontBaseUrl()}${data.path}${data.affiliateCode ? `?ref=${data.affiliateCode}${coupon ? `&coupon=${coupon}` : ''}` : ''}`)
      .catch(() => null);
    opening = { url: url!, at: Date.now(), full };
  }
  return opening.full;
}
