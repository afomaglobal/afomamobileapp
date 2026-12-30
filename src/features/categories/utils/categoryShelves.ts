import type { Category } from '../../../services/types/category';
import type { Product } from '../../../services/types/product';

/** How many products or services a category shows on the categories screen, as on the website. */
export const SHELF_SIZE = 4;

export interface CategoryShelfItem {
  category: Category;
  products: Product[];
}

const isLive = (product: Product) => product.productStatus === 'Approved' && product.status === 1;

/**
 * What a shelf shows: live products only, four at most. They stand two in a row, so a third one alone is left
 * for "See All".
 */
export function shelfProducts(products: Product[] | undefined): Product[] {
  const live = (products ?? []).filter(isLive).slice(0, SHELF_SIZE);
  return live.length === 3 ? live.slice(0, 2) : live;
}

/** The categories with something to show: the fullest first, as on the website, else in the admin's order. */
export function categoryShelves(
  categories: Category[],
  productsById: ReadonlyMap<string, Product[]>,
): CategoryShelfItem[] {
  const places = ({ products }: CategoryShelfItem) => (products.length > 2 ? 4 : products.length);
  return categories
    .map((category) => ({ category, products: productsById.get(String(category._id)) ?? [] }))
    .filter((shelf) => shelf.products.length > 0)
    .sort((a, b) => places(b) - places(a));
}

/** "24 products", or nothing while the full number isn't known. */
export function listingCount(shown: number, total: number | undefined, hasMore: boolean, noun: string): string | null {
  const count = hasMore ? (total && total > shown ? total : 0) : shown;
  return count ? `${count} ${noun}${count === 1 ? '' : 's'}` : null;
}
