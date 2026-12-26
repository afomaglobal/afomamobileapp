import { roundDisplayAmount } from '../../../services/pricing/listingCurrencyDisplay';

export interface CartTotalsInput {
  /** Item subtotal in CAD (incl. intl surcharge). */
  subtotalCad: number;
  /** Shipping in CAD for fee/total math (not display currency). */
  shippingCad: number;
  /** From couponDiscountCad. */
  discountCad?: number;
  currencyRate?: number;
  currency?: string;
  shippingPending?: boolean;
}

export interface CartTotalsResult {
  displaySubtotal: number;
  displayShipping: number | null;
  displayServiceCharge: number | null;
  displayDiscount: number;
  displayTotal: number | null;
  serviceChargeCad: number;
}

/**
 * Cart summary in the shopper's currency. Same fee as the web cart and the server quote: 3% of
 * items after the discount and shipping, rounded in that currency.
 */
export function calculateCartTotals({
  subtotalCad,
  shippingCad,
  discountCad = 0,
  currencyRate = 1,
  currency = 'CAD',
  shippingPending = false,
}: CartTotalsInput): CartTotalsResult {
  const rate = currencyRate > 0 ? currencyRate : 1;
  const toDisplay = (cad: number) => roundDisplayAmount(cad * rate, currency);
  const serviceCharge = (amount: number) => roundDisplayAmount(amount * 0.03, currency);
  const displaySubtotal = toDisplay(subtotalCad);
  const displayDiscount = toDisplay(discountCad);

  if (shippingPending) {
    return {
      displaySubtotal,
      displayShipping: null,
      displayServiceCharge: null,
      displayDiscount,
      displayTotal: null,
      serviceChargeCad: serviceCharge(displaySubtotal - displayDiscount) / rate,
    };
  }

  const displayShipping = toDisplay(shippingCad);
  const displayServiceCharge = serviceCharge(displaySubtotal - displayDiscount + displayShipping);
  const displayTotal = Math.max(
    0,
    roundDisplayAmount(
      displaySubtotal - displayDiscount + displayShipping + displayServiceCharge,
      currency,
    ),
  );

  return {
    displaySubtotal,
    displayShipping,
    displayServiceCharge,
    displayDiscount,
    displayTotal,
    serviceChargeCad: displayServiceCharge / rate,
  };
}
