import { apiClient } from '../../../services/api/client';
import { toApiError } from '../../../services/api/errors';
import { getStorefrontBaseUrl } from '../../../utils/storefrontUrl';

export interface AffiliateShop {
  _id: string;
  name: string;
  /** Missing for a shop without a page. */
  storeSlug?: string;
  logo?: string;
  joinedAt: string;
  /** From its subscription fees so far, in `currency`; null when there is no rate. */
  earned: number | null;
  /** On a paid plan now; missing from an older server. */
  paying?: boolean;
}

export interface AffiliateLinks {
  code: string;
  currency: string;
  /** % of the item price on sales; % of every subscription fee of shops they brought. 0 = nothing. */
  rates: { sale: number; shop: number };
  shops: AffiliateShop[];
}

/** GET /affiliates/me/links — refused until the affiliate is approved. */
export async function fetchAffiliateLinks(): Promise<AffiliateLinks> {
  try {
    return (await apiClient.get<AffiliateLinks>('/affiliates/me/links')).data;
  } catch (error) {
    throw toApiError(error, 'Could not load your links. Please try again.');
  }
}

/**
 * The affiliate's short link to a product or shop, by any address of it. null: no short link for
 * this page (not a product or shop), or the affiliate isn't approved.
 */
export async function fetchShortLink(address: string): Promise<{ link: string; clicks: number } | null> {
  const path = address.replace(/^https?:\/\/[^/?#]+/i, '').split(/[?#]/)[0] || '/';
  try {
    const { data } = await apiClient.post<{ code: string; clicks: number }>('/affiliates/me/short-links', { path });
    return { link: `${getStorefrontBaseUrl()}/s/${data.code}`, clicks: data.clicks };
  } catch (error) {
    const problem = toApiError(error, 'Could not make your link. Please try again.');
    if (problem.statusCode === 403 || problem.statusCode === 404) return null;
    throw problem;
  }
}
