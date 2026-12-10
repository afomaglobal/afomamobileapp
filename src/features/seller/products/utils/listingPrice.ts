import { fetchCurrencyRateToCad } from '../services/currencyRateService';

/**
 * Sellers enter one price, in the listing's currency (`currencyPrice`). The CAD price (`price`) is
 * hidden from them and worked out here when the product is saved.
 */
export interface SavedListingPrice {
  currency: string;
  /** What the form showed when the product was loaded. */
  currencyPrice: string;
  price: unknown;
  currencyRate: unknown;
}

const RATE_ERROR =
  'Could not load the exchange rate. Check your internet connection and save again.';

export function toPositiveNumber(value: unknown): number {
  const parsed = Number.parseFloat(String(value ?? ''));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function isCadCurrency(currency?: string): boolean {
  return currency?.trim().toLowerCase() === 'cad';
}

/** "35,000" → "35000", so the thousands separator is not read as the end of the number. */
export function cleanPriceInput(text: string): string {
  return text.replace(/[,\s]/g, '');
}

/** A 1:1 rate for another currency is the forms' old "rate not loaded" value. */
function usableRate(rate: unknown): number {
  const parsed = toPositiveNumber(rate);
  return parsed === 1 ? 0 : parsed;
}

/** The local price of a saved product or variation, or 0 when it cannot be worked out. */
export function getEnteredPrice(
  row: { price?: unknown; finalPrice?: unknown; currencyPrice?: unknown } | undefined,
  currencyRate: unknown,
): { amount: number; isConverted: boolean } {
  const cad = toPositiveNumber(row?.price) || toPositiveNumber(row?.finalPrice);
  const entered = toPositiveNumber(row?.currencyPrice);
  const rate = usableRate(currencyRate);
  const converted = cad && rate ? cad / rate : 0;
  // The forms save 1 when no local price was entered.
  const isPlaceholder = entered === 1 && cad > 0 && (!converted || converted >= 2);

  return entered && !isPlaceholder
    ? { amount: entered, isConverted: false }
    : { amount: converted, isConverted: true };
}

/** Local price to show when a saved product or variation is opened for editing. */
export function getEnteredPriceInput(
  row: { price?: unknown; finalPrice?: unknown; currencyPrice?: unknown },
  currency: string,
  currencyRate: unknown,
): string {
  if (isCadCurrency(currency)) {
    return row.currencyPrice != null ? String(row.currencyPrice) : '';
  }

  const { amount, isConverted } = getEnteredPrice(row, currencyRate);
  if (!amount) {
    return '';
  }
  return isConverted ? String(Number(amount.toFixed(2))) : String(amount);
}

/**
 * Handling fee / additional cost to show in a form. They are typed in the listing's currency but
 * saved only in CAD cents, so this picks the roundest local amount that gives the same CAD.
 */
export function getLocalFeeInput(fee: unknown, currency: string, currencyRate: unknown): string {
  if (fee == null || fee === '') {
    return '';
  }

  const rate = usableRate(currencyRate);
  const cad = toPositiveNumber(fee);
  if (isCadCurrency(currency) || !rate || !cad) {
    return String(fee);
  }

  const local = cad / rate;
  for (const step of [1000, 500, 100, 50, 10, 5, 1]) {
    const rounded = Math.round(local / step) * step;
    if (rounded > 0 && (rounded * rate).toFixed(2) === cad.toFixed(2)) {
      return String(rounded);
    }
  }
  return String(Number(local.toFixed(2)));
}

/** Rate to save when a form has no price of its own (customizable base product). */
export async function resolveListingRate(
  currency: string,
  saved?: { currency: string; currencyRate: unknown } | null,
): Promise<number> {
  if (isCadCurrency(currency)) {
    return 1;
  }

  const savedRate =
    saved?.currency.toLowerCase() === currency.toLowerCase() ? usableRate(saved.currencyRate) : 0;
  const rate = usableRate(await loadRateForSave(currency)) || savedRate;
  if (!rate) {
    throw new Error(RATE_ERROR);
  }
  return rate;
}

const isClose = (a: number, b: number) => a > 0 && b > 0 && a / b > 0.5 && a / b < 2;

/**
 * CAD price and rate to save. An unchanged price keeps its saved CAD price, unless that is clearly
 * wrong for the rate. Throws rather than saving a wrong CAD price.
 */
export function calculateCadPricing(
  values: { currency: string; currencyPrice: string; price: string },
  liveRate: number | null,
  saved?: SavedListingPrice | null,
): { price: string; currencyRate: number } {
  if (isCadCurrency(values.currency)) {
    return { price: values.price.trim(), currencyRate: 1 };
  }

  const local = Number(cleanPriceInput(values.currencyPrice));
  if (!Number.isFinite(local) || local <= 0) {
    throw new Error('Enter a valid price.');
  }

  const live = usableRate(liveRate);
  const savedRate = usableRate(saved?.currencyRate);
  const referenceRate = live || savedRate;
  const savedPrice = toPositiveNumber(saved?.price);

  if (
    saved &&
    referenceRate &&
    saved.currency.toLowerCase() === values.currency.toLowerCase() &&
    Number(saved.currencyPrice) === local &&
    isClose(savedPrice, local * referenceRate)
  ) {
    return {
      price: String(saved.price),
      currencyRate: isClose(savedRate, referenceRate) ? savedRate : referenceRate,
    };
  }

  if (!live) {
    throw new Error(RATE_ERROR);
  }

  const cad = (local * live).toFixed(2);
  if (Number(cad) <= 0) {
    throw new Error('This price is too low. Enter a higher price.');
  }
  return { price: cad, currencyRate: live };
}

/** Current rate to CAD, or null when it cannot be loaded (offline included). */
export async function loadRateForSave(currency: string): Promise<number | null> {
  try {
    return await fetchCurrencyRateToCad(currency);
  } catch {
    return null;
  }
}

export async function resolveCadPricing(
  values: { currency: string; currencyPrice: string; price: string },
  saved?: SavedListingPrice | null,
): Promise<{ price: string; currencyRate: number }> {
  return calculateCadPricing(values, await loadRateForSave(values.currency), saved);
}
