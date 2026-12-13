import { DIGITAL_PRODUCT_TYPE } from './mobileCatalogPolicy';

/**
 * Digital (downloadable) products are not offered in the mobile apps for now: they are not listed,
 * created, edited or sold here. Entry points simply leave them out; nothing in the app mentions them.
 */
export function isDownloadableProductManagementBlocked(productType?: string | null): boolean {
  return productType === DIGITAL_PRODUCT_TYPE;
}

/** @returns true when navigation may proceed; digital products quietly do nothing. */
export function guardDownloadableProductManagementInApp(productType?: string | null): boolean {
  return !isDownloadableProductManagementBlocked(productType);
}
