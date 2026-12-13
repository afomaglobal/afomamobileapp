export interface PaginationParams {
  page?: number;
  limit?: number;
  /** Seller management list: `products` | `services` (web `?view=` parity). */
  view?: 'products' | 'services';
  /** Seller management list: leave digital (downloadable) listings out (mobile apps). */
  excludeDownloadable?: 1;
}

export interface PaginatedResult<TItem> {
  items: TItem[];
  total?: number;
  totalPages?: number;
}
