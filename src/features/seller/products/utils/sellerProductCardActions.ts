import type { Product } from '../../../../services/types/product';
import { canSubmitProductForReview } from '../api/sellerProductsApi';
import type { SellerProductCardAction } from '../components/SellerProductCardActionsMenu';
import { getProductRouteId } from '../../../products/utils/productDisplay';

export function buildSellerProductCardActions(product: Product): SellerProductCardAction[] {
  const canSubmit = canSubmitProductForReview(product.productStatus);
  const canPreview = Boolean(getProductRouteId(product)?.trim() || product.slug?.trim());

  const actions: SellerProductCardAction[] = [
    { id: 'preview', label: 'Preview', disabled: !canPreview },
    { id: 'edit', label: 'Edit' },
  ];

  if (canSubmit) {
    actions.push({ id: 'submitForReview', label: 'Submit for Review' });
  }

  actions.push({ id: 'delete', label: 'Delete', destructive: true });

  return actions;
}
