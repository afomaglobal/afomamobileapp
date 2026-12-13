import type { SellerNavigation } from '../../../../app/navigation/sellerTypes';
import type { AdminProductAiListingType } from '../../../admin/product-management/types/adminProductAiPrefill';
import { guardDownloadableProductManagementInApp } from '../../../products/utils/downloadableProductManagementPolicy';
import { navigateToSellerProductAiListing } from './sellerProductAiListingNavigation';
import { navigateToSellerProductWizard } from './sellerProductWizardNavigation';

export function navigateToSellerProductTypePicker(navigation: SellerNavigation): void {
  navigation.navigate('SellerProductType', {});
}

export function navigateToSellerProductSubtypePicker(navigation: SellerNavigation): void {
  navigation.navigate('SellerProductSubtype');
}

export { navigateToSellerProductWizard } from './sellerProductWizardNavigation';

/**
 * Every seller, on every plan, sees the AI listing helper first (Skip → manual form). Plans only
 * change how many products a seller can list, never which features they get.
 */
export async function navigateToSellerNewListingCreate(
  navigation: SellerNavigation,
  productType: AdminProductAiListingType,
  sellerId?: string,
): Promise<void> {
  if (!guardDownloadableProductManagementInApp(productType)) {
    return;
  }

  if (sellerId?.trim()) {
    navigateToSellerProductAiListing(navigation, productType);
    return;
  }

  if (productType === 'Service') {
    navigation.navigate('SellerServiceProduct');
    return;
  }

  navigateToSellerProductWizard(navigation, productType);
}
