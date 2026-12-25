import type { Product, ProductVariation } from '../../../../services/types/product';
import type { ListingGroup } from '../../../../services/types/common';
import { VARIATION_META_KEYS } from '../../../products/utils/productVariations';
import { formatLocalMoney, normalizeCurrencyCode } from '../../../../utils/currencyFormat';
import { cleanPriceInput, getEnteredPrice, isCadCurrency, toPositiveNumber } from './listingPrice';

/**
 * The seller's and the admin's product and service lists. Same filters and words as the website
 * (lib/sellerListings.js); the server counts them (utils/sellerListings.js in the backend).
 * `admin` holds what an admin sees instead.
 */
export type ListingFilter = ListingGroup | 'all';
export type SellerListingKindFilter = 'all' | 'products' | 'services';
export type ListTone = 'success' | 'warning' | 'danger' | 'neutral';

const FILTERS: Array<{
  value: ListingFilter;
  label: string;
  alert?: boolean;
  productsOnly?: boolean;
  /** Words for the red link above the list: "2 low or sold out". */
  need?: string;
  admin?: { label?: string; alert: boolean; need?: string };
}> = [
  { value: 'all', label: 'All' },
  { value: 'live', label: 'In Shop' },
  { value: 'waiting', label: 'Waiting for Approval', admin: { label: 'To Approve', alert: true, need: 'to approve' } },
  { value: 'changes', label: 'Not Approved', alert: true, admin: { alert: false } },
  { value: 'low', label: 'Low or Sold Out', alert: true, need: 'low or sold out', productsOnly: true, admin: { alert: false, need: undefined } },
  { value: 'hidden', label: 'Hidden' },
  { value: 'draft', label: 'Drafts' },
];

export function listingFilters(
  kind: SellerListingKindFilter,
  counts?: Partial<Record<ListingFilter, number>>,
  isAdmin = false,
) {
  return FILTERS.filter((filter) => !(kind === 'services' && filter.productsOnly))
    .map((filter) => (isAdmin ? { ...filter, ...filter.admin } : filter))
    .map(({ value, label, alert, need }) => ({ value, label, alert, need, count: counts?.[value] }));
}

export function listingStatus(product: Product, isAdmin = false): { label: string; tone: ListTone } {
  if (product.productStatus === 'Approved') {
    return product.status === 1 ? { label: 'Live', tone: 'success' } : { label: 'Hidden', tone: 'neutral' };
  }
  if (product.productStatus === 'Disapproved') return { label: 'Not Approved', tone: 'danger' };
  if (product.productStatus === 'Draft') return { label: 'Draft', tone: 'neutral' };
  return { label: isAdmin ? 'To Approve' : 'Waiting for Approval', tone: 'warning' };
}

const STOCK: Record<string, [string, ListTone]> = {
  ok: ['In stock', 'neutral'],
  low: ['Running low', 'warning'],
  out: ['Sold out', 'danger'],
};

/** "12 in stock", "2 left" or "Sold out", after the price. */
export function stockLine(product: Product): { hint?: string; tone?: ListTone } {
  const stock = product.listing?.stock;
  if (!stock) return {};
  const [word, tone] = STOCK[stock.level] ?? STOCK.ok;
  if (stock.left == null || stock.level === 'out') return { hint: word, tone };
  const left = stock.left.toLocaleString('en-US');
  return { hint: stock.level === 'low' ? `${left} left` : `${left} in stock`, tone };
}

/** "Not approved: 2 things to fix" */
export const refusedText = (count: number, noun = 'thing', end = ' to fix') =>
  count ? `Not approved: ${count} ${noun}${count === 1 ? '' : 's'}${end}` : 'Not approved';

type PriceRow = Product | ProductVariation;
const rowsOf = (product: Product): PriceRow[] =>
  product.productType === 'Customizable' ? (product.variations ?? []) : [product];

/** What the seller typed for a product or one of its options, in the listing's currency. */
function typedPrice(product: Product, row: PriceRow): number {
  if (isCadCurrency(normalizeCurrencyCode(product.currency))) return toPositiveNumber(row.price);
  const { amount, isConverted } = getEnteredPrice(row, product.currencyRate);
  // A price converted back from CAD is rounded to a whole amount.
  return isConverted ? Math.round(amount) : amount;
}

/** "₦18,000", or "From ₦5,000" when the options cost different amounts. */
export function listingPrice(product: Product): string {
  const prices = rowsOf(product)
    .map((row) => typedPrice(product, row))
    .filter((price) => price > 0);
  if (!prices.length) return '—';
  const low = Math.min(...prices);
  const label = formatLocalMoney(low, normalizeCurrencyCode(product.currency));
  return prices.some((price) => price !== low) ? `From ${label}` : label;
}

/** For admins: what buyers pay in CAD, over the seller's own price when that is in another currency. */
export function adminPrice(product: Product): { value: string; hint?: string } {
  const prices = rowsOf(product)
    .map((row) => toPositiveNumber(row.finalPrice) || toPositiveNumber(row.price))
    .filter((price) => price > 0);
  if (!prices.length) return { value: '—' };
  const low = Math.min(...prices);
  const value = `${prices.some((price) => price !== low) ? 'From ' : ''}${formatLocalMoney(low, 'CAD')}`;
  if (isCadCurrency(normalizeCurrencyCode(product.currency))) return { value };
  return { value, hint: `Seller: ${listingPrice(product)}` };
}

/** The shop's name, or the seller's when the shop has none. */
export function listingSeller(product: Product): string {
  const { storeTitle, firstName, lastName } = product.seller ?? {};
  return storeTitle?.trim() || [firstName, lastName].filter(Boolean).join(' ').trim();
}

export interface PriceStockRow {
  options: Record<string, string> | null;
  name: string;
  price: string;
  /** null: stock isn't counted (services). */
  quantity: string | null;
}

function optionsOf(row: PriceRow): Record<string, string> {
  return Object.fromEntries(
    Object.entries(row)
      .filter(([key, value]) => !VARIATION_META_KEYS.has(key) && ['string', 'number'].includes(typeof value))
      .map(([key, value]) => [key, String(value).trim()]),
  );
}

/** The lines of the price and stock sheet: one, or one for each option. */
export function priceStockRows(product: Product): PriceStockRow[] {
  const hasStock = ['Standard', 'Customizable'].includes(product.productType ?? '');
  return rowsOf(product).map((row) => {
    const options = product.productType === 'Customizable' ? optionsOf(row) : null;
    const price = typedPrice(product, row);
    const quantity = row.inventory === 'OutOffStock' ? '0' : row.quantity == null ? '' : String(row.quantity);
    return {
      options,
      name: options ? Object.values(options).join(' / ') : '',
      price: price ? String(price) : '',
      quantity: hasStock ? quantity : null,
    };
  });
}

interface PriceStockValues {
  price?: number;
  quantity?: number;
}
export type PriceStockChange =
  | PriceStockValues
  | { variations: Array<PriceStockValues & { options: Record<string, string> }> };
export type PriceStockErrors = Record<number, { price?: string; quantity?: string }>;

/**
 * What changed, as PUT /products/price-stock/:id takes it (null when nothing did), or what is wrong.
 * Only changed values are sent, so a sale made while the sheet was open isn't undone.
 */
export function priceStockChange(
  before: PriceStockRow[],
  after: PriceStockRow[],
): { change: PriceStockChange | null; errors?: undefined } | { errors: PriceStockErrors } {
  const errors: PriceStockErrors = {};
  const changes: Array<PriceStockValues & { options: Record<string, string> | null }> = [];
  after.forEach((row, index) => {
    const was = before[index];
    const values: PriceStockValues = {};
    const price = cleanPriceInput(row.price);
    if (price !== cleanPriceInput(was.price)) {
      if (Number(price) > 0) values.price = Number(price);
      else errors[index] = { price: 'Enter a price above 0' };
    }
    if (row.quantity !== null) {
      const quantity = cleanPriceInput(row.quantity);
      if (quantity !== cleanPriceInput(was.quantity ?? '')) {
        if (/^\d+$/.test(quantity)) values.quantity = Number(quantity);
        else errors[index] = { ...errors[index], quantity: 'Enter a whole number, 0 or more' };
      }
    }
    if (Object.keys(values).length) changes.push({ options: row.options, ...values });
  });
  if (Object.keys(errors).length) return { errors };
  if (!changes.length) return { change: null };
  if (after[0].options) {
    return { change: { variations: changes.map((item) => ({ ...item, options: item.options ?? {} })) } };
  }
  const { options: _none, ...values } = changes[0];
  return { change: values };
}

/** "Buyers pay ₦16,200, 10% off", or "" without a discount. */
export function buyersPay(product: Product, price: string): string {
  const discount = toPositiveNumber(product.discountCode);
  const amount = Number(cleanPriceInput(price));
  if (!discount || !(amount > 0)) return '';
  const pays = Math.round(amount * (100 - discount)) / 100;
  return `Buyers pay ${formatLocalMoney(pays, normalizeCurrencyCode(product.currency))}, ${discount}% off`;
}
