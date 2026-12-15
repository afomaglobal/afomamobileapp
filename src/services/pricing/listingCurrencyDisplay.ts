/**
 * Listing display amounts — same rules as web utils/listingCurrencyDisplay.js.
 * When the shopper's currency is the listing's currency, show the seller's own amount
 * (`currencyPrice`) instead of the saved CAD price × rate, so NGN 1,350 never shows as 1,330.
 */

const ZERO_DECIMAL_CURRENCIES = new Set(['ngn', 'jpy', 'krw', 'vnd', 'clp', 'xaf', 'xof', 'xpf']);

export function normalizeCurrencyCode(code: unknown): string {
  return String(code ?? '')
    .trim()
    .toLowerCase();
}

export function isZeroDecimalCurrency(code: unknown): boolean {
  return ZERO_DECIMAL_CURRENCIES.has(normalizeCurrencyCode(code));
}

/** Shopper-facing amount for the active currency (whole units for NGN, etc.). */
export function roundDisplayAmount(amount: number, currencyCode: unknown): number {
  const n = Number(amount);
  if (!Number.isFinite(n)) return 0;
  if (isZeroDecimalCurrency(currencyCode)) return Math.round(n);
  return parseFloat(n.toFixed(2));
}

interface ListingPriceRow {
  currency?: unknown;
  currencyPrice?: unknown;
  price?: unknown;
}

/**
 * Base unit price in the viewer's currency (before discount / shipping).
 * Uses `currencyPrice` when the listing currency is the viewer's currency.
 */
export function listingDisplayBaseUnit(
  data: ListingPriceRow,
  viewerCurrency: unknown,
  cadToViewerRate: number,
): number {
  const viewer = normalizeCurrencyCode(viewerCurrency);
  const listing = normalizeCurrencyCode(data?.currency);
  const rate = Number(cadToViewerRate);
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 1;

  const listingAmount = parseFloat(String(data?.currencyPrice ?? ''));
  if (listing && viewer && listing === viewer && Number.isFinite(listingAmount) && listingAmount > 0) {
    return listingAmount;
  }

  const cad = parseFloat(String(data?.price ?? ''));
  return Number.isFinite(cad) ? cad * safeRate : 0;
}

/** CAD add-on (handling, international surcharge) → viewer currency for display. */
export function cadComponentToViewerAmount(
  cadAmount: number,
  cadToViewerRate: number,
  viewerCurrency: unknown,
): number {
  const cad = Number(cadAmount);
  const rate = Number(cadToViewerRate);
  if (!Number.isFinite(cad) || cad === 0) return 0;
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 1;
  return roundDisplayAmount(cad * safeRate, viewerCurrency);
}

/**
 * Cart line unit price (CAD), unrounded: stored CAD price × discount, plus whatever the stored
 * (cent-rounded) line price adds on top (flat-rate handling). `finalPrice` is rounded to cents,
 * and cents of CAD become visible gaps once converted (CAD 9.6508 → 9.65 is PKR 0.16), so the
 * cart would not match the product card. Same as web pricingUtils.exactUnitCad.
 */
export function exactUnitCad(
  product: { discountCode?: unknown },
  priceRow: ListingPriceRow,
  unitCad: number,
): number {
  const storedCad = parseFloat(String(priceRow?.price ?? ''));
  if (!(storedCad > 0) || !Number.isFinite(unitCad)) return unitCad;
  const discount = Number(product?.discountCode);
  const factor = Number.isFinite(discount) && discount > 0 ? 1 - discount / 100 : 1;
  const extrasCad = Math.round((unitCad - storedCad * factor) * 100) / 100;
  // Only a cent-level rounding gap is corrected; anything else means unitCad is priced differently.
  if (extrasCad < 0) return unitCad;
  return parseFloat((storedCad * factor + extrasCad).toFixed(6));
}

/**
 * Service unit price (CAD). In the listing's currency it comes from the seller's own amount, so
 * NGN 35,000 converts back to exactly 35,000; otherwise the saved CAD price, like the server quote.
 * Same as web pricingUtils.serviceUnitCad.
 */
export function serviceUnitCad(
  service: ListingPriceRow & { discountCode?: unknown; finalPrice?: unknown },
  viewer: { currency?: unknown; currencyRate?: unknown } | undefined,
): number {
  const savedUnitCad = parseFloat(String(service?.finalPrice ?? service?.price ?? '')) || 0;
  const viewerCurrency = normalizeCurrencyCode(viewer?.currency);
  const rate = parseFloat(String(viewer?.currencyRate ?? ''));
  const sellerAmount = parseFloat(String(service?.currencyPrice ?? ''));
  const storedCad = parseFloat(String(service?.price ?? ''));
  if (
    !viewerCurrency ||
    viewerCurrency !== normalizeCurrencyCode(service?.currency) ||
    !(rate > 0) ||
    !(sellerAmount > 0)
  ) {
    return savedUnitCad;
  }
  const sellerCad = sellerAmount / rate;
  // Same limit as the server: ignore seller amounts far from the saved price (bad or legacy data).
  if (storedCad > 0 && Math.abs(sellerCad - storedCad) > storedCad * 0.25) return savedUnitCad;
  const discount = Number(service?.discountCode);
  const factor = discount > 0 && discount < 100 ? 1 - discount / 100 : 1;
  return parseFloat((sellerCad * factor).toFixed(8));
}

/**
 * Cart line unit price (CAD) when the shopper pays in the listing's currency: from the
 * seller-entered amount, unrounded, so it converts back to exactly the seller's price.
 * `unitCad` is the stored CAD line price (discount + handling already applied).
 * Same as web pricingUtils.sellerPricedUnitCad.
 */
export function sellerPricedUnitCad(
  product: { currency?: unknown; discountCode?: unknown },
  priceRow: ListingPriceRow,
  unitCad: number,
  viewer: { currency?: unknown; currencyRate?: unknown } | undefined,
): number {
  const viewerCurrency = normalizeCurrencyCode(viewer?.currency);
  const listingCurrency = normalizeCurrencyCode(product?.currency);
  const rate = parseFloat(String(viewer?.currencyRate ?? ''));
  const sellerAmount = parseFloat(String(priceRow?.currencyPrice ?? ''));
  const storedCad = parseFloat(String(priceRow?.price ?? ''));
  if (
    !viewerCurrency ||
    viewerCurrency !== listingCurrency ||
    !(rate > 0) ||
    !(sellerAmount > 0) ||
    !(storedCad > 0)
  ) {
    return exactUnitCad(product, priceRow, unitCad);
  }
  const sellerCad = sellerAmount / rate;
  // Ignore seller amounts that don't match the stored price (bad or legacy data).
  if (Math.abs(sellerCad - storedCad) > storedCad * 0.25) {
    return exactUnitCad(product, priceRow, unitCad);
  }
  const discount = Number(product?.discountCode);
  const factor = Number.isFinite(discount) && discount > 0 ? 1 - discount / 100 : 1;
  // Whatever the stored line price adds on top of the discounted price (flat-rate handling).
  const extrasCad = Math.round((unitCad - storedCad * factor) * 100) / 100;
  return parseFloat((sellerCad * factor + extrasCad).toFixed(6));
}
