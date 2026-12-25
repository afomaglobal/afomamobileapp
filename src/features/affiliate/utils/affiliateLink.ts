import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '../../../constants/storageKeys';
import { apiClient } from '../../../services/api/client';
import { getStorefrontBaseUrl } from '../../../utils/storefrontUrl';

/**
 * Affiliate links: any AFOMA page with ?ref=CODE (web: lib/affiliateLink.js). The affiliate is
 * remembered for 30 days, the last link opened wins, and checkout and seller sign-up send the code.
 */
export interface Affiliate {
  code: string;
  firstName?: string;
}

const DAYS_30 = 30 * 24 * 60 * 60 * 1000;
/** Other things use ?ref= too, so only what looks like a code. */
const CODE = /^[A-Z0-9]{3,20}$/;

/** The affiliate code in an opened link, or null. */
export function affiliateCodeInUrl(url: string | null | undefined): string | null {
  const ref = /[?&]ref=([^&#]*)/.exec(url ?? '')?.[1] ?? '';
  const code = ref.trim().toUpperCase();
  return CODE.test(code) ? code : null;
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

/** Someone opened this link. A code nobody has never replaces a real one. */
export async function rememberAffiliateFromUrl(url: string | null | undefined): Promise<void> {
  const code = affiliateCodeInUrl(url);
  if (!code) return;
  const { affiliate, unknown } = await lookUpAffiliate(code);
  if (unknown) return;
  const saved = { ...(affiliate ?? { code }), until: Date.now() + DAYS_30 };
  await AsyncStorage.setItem(STORAGE_KEYS.affiliateLink, JSON.stringify(saved)).catch(() => undefined);
}

/** The affiliate whose link was opened last, in the last 30 days. */
export async function loadAffiliate(): Promise<Affiliate | null> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.affiliateLink)) ?? 'null') as (Affiliate & { until: number }) | null;
    return saved && CODE.test(saved.code) && saved.until > Date.now() ? { code: saved.code, firstName: saved.firstName } : null;
  } catch {
    return null;
  }
}

/** This AFOMA page with the affiliate's code on it, or null when it isn't an AFOMA address. */
export function affiliateUrl(address: string, code: string): string | null {
  const text = address.trim();
  if (!text) return null;
  const site = getStorefrontBaseUrl();
  const hostOf = (url: string) => /^https?:\/\/(?:www\.)?([^/?#]+)/i.exec(url)?.[1]?.toLowerCase();
  const full = text.startsWith('/') ? `${site}${text}` : /^https?:\/\//i.test(text) ? text : `https://${text}`;
  if (hostOf(full) !== hostOf(site)) return null;
  const [, path = '', query = '', hash = ''] = /^https?:\/\/[^/?#]+([^?#]*)(?:\?([^#]*))?(#.*)?$/i.exec(full) ?? [];
  const kept = query.split('&').filter((part) => part && !part.startsWith('ref='));
  return `${site}${path || '/'}?${[...kept, `ref=${code}`].join('&')}${hash}`;
}

const SHORT_LINK = /^https?:\/\/(?:www\.)?([^/?#]+)\/s\/([2-9a-z]{7})\/?(?:[?#].*)?$/i;

/** The code of a short link (…/s/x7kq2mz), or null. */
export function shortCodeInUrl(url: string | null | undefined): string | null {
  const [, host, code] = SHORT_LINK.exec(url ?? '') ?? [];
  const site = getStorefrontBaseUrl().replace(/^https?:\/\/(?:www\.)?/i, '');
  return code && host.toLowerCase() === site.toLowerCase() ? code.toLowerCase() : null;
}

/** The last one opened: navigation and the affiliate memory both ask, and it counts as one opening. */
let opening: { code: string; at: number; full: Promise<string | null> } | null = null;

/** Where a short link goes, with ?ref=CODE; any other link as it is; null when it leads nowhere or can't be asked. */
export function fullLink(url: string | null | undefined): Promise<string | null> {
  const code = shortCodeInUrl(url);
  if (!code) return Promise.resolve(url ?? null);
  if (opening?.code !== code || Date.now() - opening.at > 3000) {
    const full = apiClient
      .get<{ path: string; affiliateCode: string | null }>(`/affiliates/short/${code}`, { params: { count: 1 } })
      .then(({ data }) => `${getStorefrontBaseUrl()}${data.path}${data.affiliateCode ? `?ref=${data.affiliateCode}` : ''}`)
      .catch(() => null);
    opening = { code, at: Date.now(), full };
  }
  return opening.full;
}
