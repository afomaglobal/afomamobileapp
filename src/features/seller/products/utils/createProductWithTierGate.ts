import type { SellerProductCreatePayload } from '../api/sellerProductsApi';
import { createProduct } from '../api/sellerProductsApi';
import type { Product } from '../../../../services/types/product';

/** Creates a product. When the seller's plan doesn't allow it, the caller gets the error (see productTierErrors). */
export async function createProductWithTierGate(payload: SellerProductCreatePayload): Promise<Product> {
  return createProduct(payload);
}
