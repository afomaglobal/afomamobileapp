/** Filters of the seller management list; the server counts each one. */
export type ListingGroup = 'live' | 'hidden' | 'waiting' | 'changes' | 'low' | 'draft';

export interface PaginationParams {
  page?: number;
  limit?: number;
  /** Seller management list: `products` | `services` (web `?view=` parity). */
  view?: 'products' | 'services';
  /** Seller management list: leave digital (downloadable) listings out (mobile apps). */
  excludeDownloadable?: 1;
  /** Seller management list: only this group of listings. */
  group?: ListingGroup;
  /** Seller management list: name or SKU. */
  search?: string;
  /** Seller management list: also return `counts`, and `listing` on each product. */
  summary?: 1;
}

export interface PaginatedResult<TItem> {
  items: TItem[];
  total?: number;
  totalPages?: number;
}
