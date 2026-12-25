import { apiClient } from '../../../services/api/client';
import { toApiError } from '../../../services/api/errors';

export interface AffiliateShop {
  _id: string;
  name: string;
  /** Missing for a shop without a page. */
  storeSlug?: string;
  logo?: string;
  joinedAt: string;
  /** From its subscription fees so far, in `currency`; null when there is no rate. */
  earned: number | null;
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
