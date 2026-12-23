import type { Product } from '../../../../services/types/product';

/**
 * "Custom shipping options" on the seller and admin product forms (free delivery or a handling fee for
 * one product). Hidden: new products use the shop's delivery settings. Set true to show it again.
 */
export const SHOW_PRODUCT_SHIPPING_SECTION: boolean = false;

export interface SavedProductShipping {
  freeDelivery: boolean;
  handlingFee: string | number;
  additionalCost: string | number;
}

const NO_PRODUCT_SHIPPING: SavedProductShipping = {
  freeDelivery: false,
  handlingFee: '',
  additionalCost: '',
};

/**
 * The shipping settings a product already has, exactly as saved (CAD). The product forms send these
 * back while their shipping section is hidden, so an edit never changes what customers pay.
 */
export function savedProductShipping(
  product?: Pick<Product, 'freeDelivery' | 'handlingFee' | 'additionalCost'>,
): SavedProductShipping {
  if (!product?.freeDelivery && !product?.handlingFee) {
    return NO_PRODUCT_SHIPPING;
  }

  return {
    freeDelivery: Boolean(product.freeDelivery),
    handlingFee: product.handlingFee ?? '',
    additionalCost: product.additionalCost ?? '',
  };
}
