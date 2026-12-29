import type { DownloadableProductWritePayload } from '../api/sellerProductsApi';
import type {
  DownloadableFileEntry,
  DownloadableProductFormValues,
} from '../types/downloadableProductForm';
import type { StandardProductImageEntry } from '../types/standardProductForm';
import { normalizeDiscountCode } from './listingFormRules';

export function buildDownloadableProductPayload(
  values: DownloadableProductFormValues,
  images: StandardProductImageEntry[],
  downloadFile: DownloadableFileEntry | null,
  sellerId: string,
  currencyRate: number,
  productStatus?: string,
): DownloadableProductWritePayload {
  // '' takes a saved discount off.
  const discountCode = normalizeDiscountCode(values.discountCode);

  const payload: DownloadableProductWritePayload = {
    productName: values.productName.trim(),
    description: values.description.trim(),
    Category: values.categoryId,
    SubCategory: values.subCategoryId,
    childCategory: values.childCategoryId || null,
    inventory: values.inventory,
    price: values.price.trim(),
    commodityCode: values.commodityCode.trim(),
    metaTitle: values.metaTitle.trim(),
    metaKeywords: values.metaKeywords.trim(),
    metaDesc: values.metaDesc.trim(),
    discountCode,
    seller: sellerId,
    images: images
      .filter((image) => image.imageUrl && image.fileName)
      .map((image) => ({
        imageUrl: image.imageUrl!,
        fileName: image.fileName!,
        altText: image.altText.trim(),
      })),
    // A new listing has none; a saved one keeps its own.
    videos: values.savedVideos ?? [],
    productType: 'Downloadable',
    currency: values.currency || 'ngn',
    currencyPrice: values.currencyPrice.trim() ? values.currencyPrice.trim() : 1,
    currencyRate: currencyRate || 1,
    downloadableLink: {
      featuredProduct: downloadFile?.featuredProduct ?? '',
      featuredProductUrl: downloadFile?.featuredProductUrl ?? '',
    },
  };

  if (productStatus) {
    payload.productStatus = productStatus;
  }

  return payload;
}
