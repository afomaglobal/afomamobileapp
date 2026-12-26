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
  /** The email is how the server knows a guest who already used the coupon. */
  buyer: { currency?: string; country?: string; email?: string };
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

/** Shown when pricing fails for a reason that isn't about the cart (no `code`), e.g. the server is down. */
export const QUOTE_FAILED_MESSAGE =
  "We couldn't price your order just now, so you can't pay yet. Please try again in a few minutes.";

/** POST /checkout/quote. Errors about the cart carry a `code` and explain themselves. */
export async function requestCheckoutQuote(body: CheckoutQuoteRequest): Promise<CheckoutQuoteResult> {
  try {
    const quote = await apiPost<CheckoutQuote>('/checkout/quote', body, undefined, 'Could not price your order');
    return { status: 'ready', quote };
  } catch (err) {
    const data = err instanceof ApiError ? err.data : undefined;
    const code = typeof data?.code === 'string' ? data.code : undefined;
    const message = (code && typeof data?.error === 'string' && data.error) || QUOTE_FAILED_MESSAGE;
    return { status: 'error', error: message, code };
  }
}
