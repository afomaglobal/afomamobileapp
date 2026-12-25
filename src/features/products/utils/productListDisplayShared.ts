import type { Product } from '../../../services/types/product';
import { formatCadAmount } from '../../../utils/currencyFormat';

export function formatProductListPrice(product: Product): string {
  if (product.productType === 'Customizable') {
    const price = product.variations?.[0]?.price;
    return formatCadAmount(price);
  }

  if (product.finalPrice != null) {
    return formatCadAmount(product.finalPrice);
  }

  return '—';
}

export function formatProductApprovalStatus(productStatus?: string): string {
  if (productStatus === 'Review') {
    return 'In Review';
  }

  return productStatus?.trim() || '—';
}

export function formatProductInventoryStatus(status?: number): string {
  if (status === 1) {
    return 'Active';
  }

  if (status === 0) {
    return 'Inactive';
  }

  return '—';
}

export function getProductListCategoryLabel(product: Product): string | undefined {
  return product.Category?.name?.trim() || undefined;
}

export function formatProductListStockLabel(product: Product): string | null {
  if (product.productType === 'Downloadable' || product.productType === 'Service') {
    return null;
  }

  if (product.productType === 'Customizable') {
    const total = (product.variations ?? []).reduce((sum, variation) => {
      const qty = Number(variation.quantity);
      return sum + (Number.isFinite(qty) ? qty : 0);
    }, 0);

    if (total <= 0) {
      return 'Out of stock';
    }

    if (total <= 5) {
      return `Low Stock (${total})`;
    }

    return `${total} in stock`;
  }

  const quantity = Number(product.quantity);
  if (!Number.isFinite(quantity)) {
    return null;
  }

  if (product.inventory === 'OutOffStock' || quantity <= 0) {
    return 'Out of stock';
  }

  if (quantity <= 5) {
    return `Low Stock (${quantity})`;
  }

  return `${quantity} in stock`;
}
