import { useEffect, useMemo, useState } from 'react';

import {
  requestCheckoutQuote,
  type CheckoutQuoteRequest,
  type CheckoutQuoteResult,
} from '../../../services/api/checkoutQuoteApi';
import type { CartMap } from '../../../services/types/cart';
import { loadAffiliate, loadLinkCoupons, type Affiliate } from '../../affiliate/utils/affiliateLink';
import { serviceAddOnIds } from '../../services/utils/serviceCartLine';
import { isCartLineShippable } from '../utils/buildCheckoutOrderPayload';
import type { ShippingAddress } from '../types/shippingAddress';
import type { CheckoutShippingOption } from './useCheckoutShippingRates';

export type CheckoutQuoteState = CheckoutQuoteResult | { status: 'loading' };

/** Quote request for the cart, in cart order (the server checks the paid cart against it). */
export function buildCheckoutQuoteRequest(
  cart: CartMap,
  selectedOptions: CheckoutShippingOption[],
  options: {
    couponCode?: string;
    affiliateCode?: string;
    currency?: string;
    country?: string;
    email?: string;
    deliveryAddress?: ShippingAddress;
    payAtVenue?: boolean;
  },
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
  const address = options.deliveryAddress;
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
    affiliateCode: options.affiliateCode || undefined,
    buyer: { currency: options.currency, country: options.country, email: options.email?.trim() || undefined },
    // Where the order goes: refused when delivery was priced for another address.
    deliveryAddress:
      address && shipping.length
        ? {
            country: address.country,
            state: address.state,
            city: address.city,
            streetAddress: address.streetAddress,
            ZipCode: address.zip,
          }
        : undefined,
    payAtVenue: Boolean(options.payAtVenue),
  };
}

/**
 * Without a coupon of the buyer's own, the ones of opened links are tried in turn: guests and "book now" come here
 * without the cart applying it. They didn't type it, so when it is refused (also when the cart did apply it, and got
 * smaller since) the order goes on without it.
 */
export async function quoteWithLinkCoupon(request: CheckoutQuoteRequest, linkCoupons: string[]): Promise<CheckoutQuoteResult> {
  const own = request.couponCode;
  if (own && !linkCoupons.includes(own)) return requestCheckoutQuote(request);
  for (const couponCode of [...new Set(own ? [own, ...linkCoupons] : linkCoupons)]) {
    const result = await requestCheckoutQuote({ ...request, couponCode });
    if (result.status !== 'error' || !result.code?.startsWith('COUPON_')) return result;
  }
  return requestCheckoutQuote({ ...request, couponCode: undefined });
}

/** Prices the cart on the server whenever the cart, shipping, coupon or currency changes. */
export function useCheckoutQuote(params: {
  cart: CartMap;
  selectedOptions: CheckoutShippingOption[];
  couponCode?: string;
  currency?: string;
  country?: string;
  email?: string;
  deliveryAddress?: ShippingAddress;
  payAtVenue?: boolean;
  enabled: boolean;
}): CheckoutQuoteState {
  const { cart, selectedOptions, couponCode, currency, country, email, deliveryAddress, payAtVenue, enabled } = params;
  const [state, setState] = useState<CheckoutQuoteState>({ status: 'loading' });

  // Whose link the buyer came through; undefined until it is read from the phone.
  const [affiliate, setAffiliate] = useState<Affiliate | null>();
  const affiliateCode = affiliate?.code;
  useEffect(() => {
    let cancelled = false;
    void loadAffiliate().then((found) => {
      if (!cancelled) setAffiliate(found);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const request = useMemo(
    () => buildCheckoutQuoteRequest(cart, selectedOptions, { couponCode, affiliateCode, currency, country, email, deliveryAddress, payAtVenue }),
    [cart, selectedOptions, couponCode, affiliateCode, currency, country, email, deliveryAddress, payAtVenue],
  );
  const requestKey = JSON.stringify(request);

  useEffect(() => {
    if (!enabled || affiliate === undefined || !request.lines.length) return undefined;
    let cancelled = false;
    setState((prev) => (prev.status === 'ready' ? prev : { status: 'loading' }));
    void loadLinkCoupons(cart)
      .then((coupons) => quoteWithLinkCoupon(request, coupons))
      .then((result) => {
        if (!cancelled) setState(result);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey, enabled, affiliate]);

  return state;
}
