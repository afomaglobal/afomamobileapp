import { Alert } from 'react-native';

import { DIGITAL_PRODUCT_TYPE } from './mobileCatalogPolicy';

/** Sellers and admins manage downloadable listings on the website (App Store 3.1.1 / Play payments). */
export const DOWNLOADABLE_PRODUCT_MANAGEMENT_BLOCKED_MESSAGE =
  'Downloadable products can’t be created or edited in the app. Manage them on the AFOMA website.';

export function isDownloadableProductManagementBlocked(productType?: string | null): boolean {
  return productType === DIGITAL_PRODUCT_TYPE;
}

export function alertDownloadableProductBlockedInApp(onDismiss?: () => void): void {
  Alert.alert('Not available in app', DOWNLOADABLE_PRODUCT_MANAGEMENT_BLOCKED_MESSAGE, [
    { text: 'OK', onPress: onDismiss },
  ]);
}

/** @returns true when navigation may proceed */
export function guardDownloadableProductManagementInApp(
  productType?: string | null,
  onBlocked?: () => void,
): boolean {
  if (!isDownloadableProductManagementBlocked(productType)) {
    return true;
  }
  alertDownloadableProductBlockedInApp(onBlocked);
  return false;
}