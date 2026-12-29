import type { StandardProductImageEntry } from '../../seller/products/types/standardProductForm';
import type { ServiceProductFormValues } from '../types/serviceProductForm';
import { serializeServiceAddOnsForApi } from './serviceAddOns';
import { serviceTypeForApi } from './serviceTypeForm';

export function buildServiceProductPayload(
  values: ServiceProductFormValues,
  images: StandardProductImageEntry[],
  sellerId: string,
  currencyRate: number,
  productStatus?: string,
  /** The saved service's videos: the form doesn't edit them, so an update keeps them. */
  savedVideos: unknown[] = [],
): Record<string, unknown> {
  const shortDesc = values.description.trim().slice(0, 200);
  const payload: Record<string, unknown> = {
    productName: values.productName.trim(),
    shortDesc,
    description: values.description.trim(),
    Category: values.categoryId,
    SubCategory: values.subCategoryId,
    price: values.price.trim(),
    currency: values.currency || 'ngn',
    currencyPrice: values.currencyPrice.trim() || values.price.trim() || 1,
    currencyRate: currencyRate || 1,
    // An empty value removes a saved discount.
    discountCode: values.addDiscount ? values.discountCode.trim() : '',
    inventory: 'InStock',
    quantity: 1,
    images: images
      .filter((image) => image.imageUrl && image.fileName)
      .map((image) => ({
        imageUrl: image.imageUrl!,
        fileName: image.fileName!,
        altText: image.altText?.trim() ?? '',
      })),
    videos: savedVideos,
    seller: sellerId,
    productType: 'Service',
    serviceDetails: {
      ...serviceTypeForApi(values),
      bufferMinutes: 0,
      serviceLocation: values.serviceLocation,
      staffIds: values.staffIds.filter(Boolean),
      acceptPayAtVenue: true,
      addOns: serializeServiceAddOnsForApi(values.serviceAddOns),
    },
    metaTitle: values.metaTitle.trim() || values.productName.trim(),
    metaKeywords: values.metaKeywords.trim(),
    metaDesc: values.metaDesc.trim() || shortDesc,
  };

  if (productStatus) {
    payload.productStatus = productStatus;
  }

  return payload;
}
