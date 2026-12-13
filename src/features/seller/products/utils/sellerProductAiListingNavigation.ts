import type { SellerNavigation } from '../../../../app/navigation/sellerTypes';
import type { AdminProductAiListingType } from '../../../admin/product-management/types/adminProductAiPrefill';
import { clearAdminProductAiPrefill } from '../../../admin/product-management/state/adminProductAiPrefill';
import { guardDownloadableProductManagementInApp } from '../../../products/utils/downloadableProductManagementPolicy';
import { navigateToSellerProductWizard } from './sellerProductWizardNavigation';

export function navigateToSellerProductAiListing(
  navigation: SellerNavigation,
  productType: AdminProductAiListingType,
  options: { returnToForm?: boolean } = {},
): void {
  if (!guardDownloadableProductManagementInApp(productType)) {
    return;
  }
  navigation.navigate('SellerProductAiListing', {
    productType,
    returnToForm: options.returnToForm,
  });
}

export function navigateToSellerWizardAfterAiPrefill(
  navigation: SellerNavigation,
  productType: AdminProductAiListingType,
  skipPrefill = false,
): void {
  if (skipPrefill) {
    clearAdminProductAiPrefill();
  }

  if (productType === 'Service') {
    navigation.navigate('SellerServiceProduct');
    return;
  }

  navigateToSellerProductWizard(navigation, productType);
}
