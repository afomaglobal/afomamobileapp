import { useEffect, useMemo, useState } from 'react';

import { usePricing } from '../../../app/providers/PricingProvider';
import { getRelatedProductsPage } from '../../../services/api/productsApi';
import type { Category } from '../../../services/types/category';
import type { Product } from '../../../services/types/product';
import { applyProductPricing } from '../../products/utils/productDisplay';
import { fetchServicesByCategoryId } from '../../services/api/servicesApi';
import { isServiceVerticalCategory } from '../../services/utils/serviceCategoryConfig';
import { categoryShelves, SHELF_SIZE, shelfProducts } from '../utils/categoryShelves';

/** Shown again at once when the screen is reopened, while the new ones load. */
let lastLoaded: ReadonlyMap<string, Product[]> = new Map();

async function loadShelf(category: Category): Promise<Product[]> {
  const id = String(category._id);
  const page = { page: 1, limit: SHELF_SIZE };
  return shelfProducts(
    isServiceVerticalCategory(category)
      ? (await fetchServicesByCategoryId(id, page)).services
      : (await getRelatedProductsPage(id, page)).products,
  );
}

/** A few products of every category. A category whose products won't load keeps what it had, or has no shelf. */
export function useCategoryShelves(categories: Category[]) {
  const { userInfo } = usePricing();
  const [productsById, setProductsById] = useState(lastLoaded);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const withId = categories.filter((category) => category._id);
  const key = withId.map((category) => category._id).join();

  useEffect(() => {
    if (!key) {
      return undefined;
    }
    let left = false;
    void Promise.all(
      withId.map(async (category): Promise<[string, Product[]]> => {
        const id = String(category._id);
        return [id, await loadShelf(category).catch(() => lastLoaded.get(id) ?? [])];
      }),
    ).then((entries) => {
      lastLoaded = new Map(entries);
      if (!left) {
        setProductsById(lastLoaded);
        setLoadedKey(key);
      }
    });
    return () => {
      left = true;
    };
    // Only when the list itself changes, not on every new array.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const shelves = useMemo(
    () =>
      categoryShelves(categories, productsById).map((shelf) => ({
        ...shelf,
        products: applyProductPricing(shelf.products, userInfo),
      })),
    [categories, productsById, userInfo],
  );

  return { shelves, isLoading: Boolean(key) && loadedKey !== key && shelves.length === 0 };
}
