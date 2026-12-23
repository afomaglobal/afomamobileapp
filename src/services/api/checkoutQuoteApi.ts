import { ApiError } from './errors';
import { apiPost } from './request';

/**
 * Server-priced checkout (pricing version 2). The server prices the cart in the buyer's
 * currency from the database; payments send the quote's id so the amount charged is the
 * amount shown. The server refuses payments and orders without one.
 */
export interface CheckoutQuoteLineRequest {
  productId: string;
  selectedVariations?: unknown[];
  quantity: number;
  bookingId?: string;
  /** Service add-ons chosen for this line; the server prices them. */
  addOnIds?: string[];
  /** Hourly services: the hours booked. */
  hours?: number;
  /** Set dates: the chosen date; `quantity` is the seats. */
  sessionId?: string;
}

export interface CheckoutQuoteRequest {
  lines: CheckoutQuoteLineRequest[];
  shipping: Array<{ sellerId: string; quoteToken: string }>;
  couponCode?: string;
  /** Whose affiliate link the buyer came through. */
  affiliateCode?: string;
  buyer: { currency?: string; country?: string };
  deliveryAddress?: {
    country?: string;
    state?: string;
    city?: string;
    streetAddress?: string;
    ZipCode?: string;
  };
  payAtVenue?: boolean;
}

export interface CheckoutQuoteTotals {
  items: number;
  discount: number;
  surcharge: number;
  shipping: number;
  serviceFee: number;
  total: number;
}

export interface CheckoutQuote {
  quoteId: string;
  orderCurrency: string;
  rateCadToOrder: number;
  totals: CheckoutQuoteTotals;
  totalsCad: CheckoutQuoteTotals;
  coupon?: { couponCode?: string } | null;
}

export type CheckoutQuoteResult =
  | { status: 'ready'; quote: CheckoutQuote }
  | { status: 'error'; error: string; code?: string };

/** POST /checkout/quote */
export async function requestCheckoutQuote(body: CheckoutQuoteRequest): Promise<CheckoutQuoteResult> {
  try {
    const quote = await apiPost<CheckoutQuote>('/checkout/quote', body, undefined, 'Could not price your order');
    return { status: 'ready', quote };
  } catch (err) {
    const data = err instanceof ApiError ? err.data : undefined;
    const code = typeof data?.code === 'string' ? data.code : undefined;
    const message =
      (typeof data?.error === 'string' && data.error) ||
      (err instanceof Error && err.message) ||
      'Could not price your order';
    return { status: 'error', error: message, code };
  }
}
