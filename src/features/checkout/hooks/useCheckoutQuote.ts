import { useEffect, useMemo, useState } from 'react';

import {
  requestCheckoutQuote,
  type CheckoutQuoteRequest,
  type CheckoutQuoteResult,
} from '../../../services/api/checkoutQuoteApi';
import type { CartMap } from '../../../services/types/cart';
import { serviceAddOnIds } from '../../services/utils/serviceCartLine';
import { isCartLineShippable } from '../utils/buildCheckoutOrderPayload';
import type { CheckoutShippingOption } from './useCheckoutShippingRates';

export type CheckoutQuoteState = CheckoutQuoteResult | { status: 'loading' };

/** Quote request for the cart, in cart order (the server checks the paid cart against it). */
export function buildCheckoutQuoteRequest(
  cart: CartMap,
  selectedOptions: CheckoutShippingOption[],
  options: { couponCode?: string; currency?: string; country?: string; payAtVenue?: boolean },
): CheckoutQuoteRequest {
  const lines = Object.values(cart);
  const bySeller = new Map(selectedOptions.map((o) => [o.sellerId, o]));
  const shipping: CheckoutQuoteRequest['shipping'] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    if (!isCartLineShippable(line)) continue;
    const sellerId = line.productData?.seller?._id;
    if (!sellerId || seen.has(sellerId)) continue;
    const token = bySeller.get(sellerId)?.option?.quoteToken;
    if (token) {
      shipping.push({ sellerId, quoteToken: token });
      seen.add(sellerId);
    }
  }
  return {
    lines: lines.map((line) => ({
      productId: String(line.productData?._id ?? ''),
      selectedVariations: line.selectedVariations ?? [],
      quantity: Number(line.orderQuantiy) || 1,
      bookingId: line.bookingDetails?.bookingRef || undefined,
      addOnIds: serviceAddOnIds(line.bookingDetails),
      hours: line.bookingDetails?.hours || undefined,
      sessionId: line.bookingDetails?.sessionId || undefined,
    })),
    shipping,
    couponCode: options.couponCode?.trim() || undefined,
    buyer: { currency: options.currency, country: options.country },
    payAtVenue: Boolean(options.payAtVenue),
  };
}

/** Prices the cart on the server whenever the cart, shipping, coupon or currency changes. */
export function useCheckoutQuote(params: {
  cart: CartMap;
  selectedOptions: CheckoutShippingOption[];
  couponCode?: string;
  currency?: string;
  country?: string;
  payAtVenue?: boolean;
  enabled: boolean;
}): CheckoutQuoteState {
  const { cart, selectedOptions, couponCode, currency, country, payAtVenue, enabled } = params;
  const [state, setState] = useState<CheckoutQuoteState>({ status: 'loading' });

  const request = useMemo(
    () => buildCheckoutQuoteRequest(cart, selectedOptions, { couponCode, currency, country, payAtVenue }),
    [cart, selectedOptions, couponCode, currency, country, payAtVenue],
  );
  const requestKey = JSON.stringify(request);

  useEffect(() => {
    if (!enabled || !request.lines.length) return undefined;
    let cancelled = false;
    setState((prev) => (prev.status === 'ready' ? prev : { status: 'loading' }));
    void requestCheckoutQuote(request).then((result) => {
      if (!cancelled) setState(result);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey, enabled]);

  return state;
}
