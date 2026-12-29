import type { CustomizableProductFormValues } from '../types/customizableProductForm';
import type { VariationRow } from '../types/customizableProductForm';
import type { StandardProductImageEntry } from '../types/standardProductForm';
import type { CustomizableWizardStepId } from './productTypeConstants';
import {
  discountCodeError,
  DUPLICATE_VARIATION_MESSAGE,
  duplicateVariationIndex,
  normalizeVariationInventory,
} from './listingFormRules';
import { listingImagesError } from './listingImageRules';
import { SHOW_PRODUCT_SHIPPING_SECTION } from './productShippingSection';
import { CUSTOMIZABLE_PRODUCT_MIN_IMAGES } from './productTypeConstants';

const NUMERIC_PATTERN = /^[0-9]+(\.[0-9]+)?$/;

function positiveNumber(value: string, label: string): string | undefined {
  if (!value.trim()) {
    return 'Required';
  }

  if (!NUMERIC_PATTERN.test(value.trim())) {
    return 'Please enter numbers only';
  }

  const parsed = parseFloat(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return `${label} must be greater than 0`;
  }

  return undefined;
}

function validateShippingExtras(values: CustomizableProductFormValues): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!SHOW_PRODUCT_SHIPPING_SECTION || !values.isCustomShipping) {
    return errors;
  }

  if (!values.handlingFee.trim()) {
    errors.handlingFee = 'Required';
  }

  if (values.freeDelivery && values.handlingFee.trim() && !values.additionalCost.trim()) {
    errors.additionalCost = 'Required';
  }

  return errors;
}

function validateAdditionalFields(values: CustomizableProductFormValues): Record<string, string> {
  const errors: Record<string, string> = {};

  // Customs code, search fields and discount are optional (web lib/productForm.js).
  const discountError = discountCodeError(values.discountCode);
  if (discountError) {
    errors.discountCode = discountError;
  }

  return errors;
}

export function validateCustomizableProductStep(
  step: CustomizableWizardStepId,
  values: CustomizableProductFormValues,
  images: StandardProductImageEntry[],
  savedImages: StandardProductImageEntry[] = [],
): Record<string, string> {
  const errors: Record<string, string> = {};

  switch (step) {
    case 'basic': {
      if (!values.productName.trim()) {
        errors.productName = 'Required';
      } else if (values.productName.trim().length > 120) {
        errors.productName = 'Product title must be 120 characters or less';
      }

      if (!values.description.trim()) {
        errors.description = 'Required';
      }
      break;
    }

    case 'categories': {
      if (!values.categoryId) {
        errors.categoryId = 'Required';
      }
      if (!values.subCategoryId) {
        errors.subCategoryId = 'Required';
      }
      break;
    }

    case 'images': {
      const imagesError = listingImagesError(CUSTOMIZABLE_PRODUCT_MIN_IMAGES, images, savedImages);
      if (imagesError) {
        errors.images = imagesError;
      }
      break;
    }

    case 'shipping': {
      // Package specifications are checked on the variations step.
      for (const [field, label] of [['dispatchDays', 'Days']] as const) {
        const fieldError = positiveNumber(values[field], label);
        if (fieldError) {
          errors[field] = fieldError;
        }
      }

      Object.assign(errors, validateShippingExtras(values));
      break;
    }

    case 'additional':
      Object.assign(errors, validateAdditionalFields(values));
      break;

    default:
      break;
  }

  return errors;
}

export function validateCustomizableProductForm(
  values: CustomizableProductFormValues,
  images: StandardProductImageEntry[],
  savedImages: StandardProductImageEntry[] = [],
): Record<string, string> {
  const steps: CustomizableWizardStepId[] = [
    'basic',
    'categories',
    'images',
    'shipping',
    'additional',
  ];

  return steps.reduce<Record<string, string>>((accumulator, step) => {
    const stepErrors = validateCustomizableProductStep(step, values, images, savedImages);
    return { ...accumulator, ...stepErrors };
  }, {});
}

export function validateVariationRows(
  rows: VariationRow[],
  selectedAttributes: string[],
  hasCurrency: boolean,
  _hasImages?: boolean,
): Record<number, Record<string, string>> {
  const rowErrors: Record<number, Record<string, string>> = {};

  rows.forEach((row, index) => {
    const errors: Record<string, string> = {};

    selectedAttributes.forEach((attribute) => {
      if (!String(row[attribute] ?? '').trim()) {
        errors[attribute] = 'Required';
      }
    });

    if (duplicateVariationIndex(rows, index, selectedAttributes) >= 0) {
      selectedAttributes.forEach((attribute) => {
        errors[attribute] = DUPLICATE_VARIATION_MESSAGE;
      });
    }

    const inventory = normalizeVariationInventory(row.inventory);
    if (!inventory) {
      errors.inventory = 'Required';
    }

    const quantity = String(row.quantity ?? '').trim();
    if (inventory === 'In Stock' && !quantity) {
      errors.quantity = 'Required';
    } else if (quantity && !/^[0-9]+$/.test(quantity)) {
      errors.quantity = 'Use whole numbers only';
    }

    if (hasCurrency && !String(row.currencyPrice ?? '').trim()) {
      errors.currencyPrice = 'Required';
    }

    // The photo is optional: an option without one shows the main photo (web lib/productOptions.js).

    if (!String(row.price ?? '').trim()) {
      errors.price = 'Required';
    }

    if (Object.keys(errors).length > 0) {
      rowErrors[index] = errors;
    }
  });

  return rowErrors;
}
