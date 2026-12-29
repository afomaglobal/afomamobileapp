import type { CustomizableProductWritePayload } from '../api/sellerProductsApi';
import type { CustomizableProductFormValues } from '../types/customizableProductForm';
import type { StandardProductImageEntry } from '../types/standardProductForm';
import { cleanPriceInput } from './listingPrice';
import { normalizeDiscountCode } from './listingFormRules';
import { savedProductShipping, SHOW_PRODUCT_SHIPPING_SECTION } from './productShippingSection';

export function buildCustomizableProductPayload(
  values: CustomizableProductFormValues,
  images: StandardProductImageEntry[],
  sellerId: string,
  currencyRate: number,
  productStatus?: string,
): CustomizableProductWritePayload {
  let handlingFee: string | number = cleanPriceInput(values.handlingFee);
  let additionalCost: string | number = cleanPriceInput(values.additionalCost);

  if (values.isCustomShipping) {
    if (values.currency !== 'cad' && values.handlingFee.trim()) {
      handlingFee = parseFloat((parseFloat(handlingFee) * currencyRate).toFixed(2));
    }

    if (values.currency !== 'cad' && values.additionalCost.trim()) {
      additionalCost = parseFloat((parseFloat(additionalCost) * currencyRate).toFixed(2));
    }
  } else {
    handlingFee = '';
    additionalCost = '';
  }

  // '' takes a saved discount off.
  const discountCode = normalizeDiscountCode(values.discountCode);

  const payload: CustomizableProductWritePayload = {
    productName: values.productName.trim(),
    description: values.description.trim(),
    Category: values.categoryId,
    SubCategory: values.subCategoryId,
    childCategory: values.childCategoryId || null,
    weight: values.weight.trim(),
    length: values.length.trim(),
    width: values.width.trim(),
    height: values.height.trim(),
    dispatchDays: values.dispatchDays.trim(),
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
    productType: 'Customizable',
    ...(SHOW_PRODUCT_SHIPPING_SECTION
      ? {
          freeDelivery: values.isCustomShipping ? values.freeDelivery : false,
          handlingFee,
          additionalCost,
        }
      : values.savedShipping ?? savedProductShipping()),
    currency: values.currency || 'ngn',
    currencyPrice: values.currencyPrice.trim() ? values.currencyPrice.trim() : 1,
    currencyRate: currencyRate || 1,
  };

  if (productStatus) {
    payload.productStatus = productStatus;
  }

  return payload;
}
