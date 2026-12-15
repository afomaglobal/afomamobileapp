import { ApiError } from './errors';
import { apiPost } from './request';

/**
 * Server-priced checkout (pricing version 2). The server prices the cart in the buyer's
 * currency from the database; payments send the quote's id so the amount charged is the
 * amount shown. When the server has it switched off it answers PRICING_V2_OFF and the app
 * keeps the older checkout.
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
  /** Trainings: the chosen date; `quantity` is the places. */
  sessionId?: string;
}

export interface CheckoutQuoteRequest {
  lines: CheckoutQuoteLineRequest[];
  shipping: Array<{ sellerId: string; quoteToken: string }>;
  couponCode?: string;
  buyer: { currency?: string; country?: string };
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
  | { status: 'disabled' }
  | { status: 'error'; error: string; code?: string };

/** POST /checkout/quote */
export async function requestCheckoutQuote(body: CheckoutQuoteRequest): Promise<CheckoutQuoteResult> {
  try {
    const quote = await apiPost<CheckoutQuote>('/checkout/quote', body, undefined, 'Could not price your order');
    return { status: 'ready', quote };
  } catch (err) {
    const data = err instanceof ApiError ? err.data : undefined;
    const code = typeof data?.code === 'string' ? data.code : undefined;
    if (code === 'PRICING_V2_OFF' || (err instanceof ApiError && err.statusCode === 404)) {
      return { status: 'disabled' };
    }
    const message =
      (typeof data?.error === 'string' && data.error) ||
      (err instanceof Error && err.message) ||
      'Could not price your order';
    return { status: 'error', error: message, code };
  }
}
