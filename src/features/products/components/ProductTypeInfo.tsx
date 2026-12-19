import { AppBadge } from '../../../components/ui/AppBadge';
import type { Product } from '../../../services/types/product';

export interface ProductTypeTagsProps {
  productType?: Product['productType'];
}

export function ProductTypeTags({ productType }: ProductTypeTagsProps) {
  if (productType === 'Downloadable') {
    return <AppBadge label="Downloadable" variant="neutral" />;
  }

  if (productType === 'Customizable') {
    return <AppBadge label="Customizable" variant="neutral" />;
  }

  if (productType === 'Service') {
    return <AppBadge label="Service" variant="neutral" />;
  }

  return null;
}
