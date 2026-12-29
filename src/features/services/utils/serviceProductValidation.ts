import type { StandardProductImageEntry } from '../../seller/products/types/standardProductForm';
import type { ServiceProductFormValues } from '../types/serviceProductForm';
import { sessionsError } from './serviceTypeForm';
import { serviceAddOnsErrors } from './serviceAddOns';
import { SERVICE_MIN_IMAGES, type ServiceWizardStepId } from './serviceProductConstants';

const INTEGER_PATTERN = /^[0-9]+$/;
const NUMERIC_PATTERN = /^[0-9]+(\.[0-9]+)?$/;

/** What is wrong with the set dates, with the price and discount as entered so far. */
function datesError(values: ServiceProductFormValues): string {
  const price = values.currency === 'cad' ? values.price : values.currencyPrice;
  const discount = values.addDiscount ? Number(values.discountCode) || 0 : 0;
  return sessionsError(values.sessions, discount, Number(price) || 0);
}

export function validateServiceProductStep(
  step: ServiceWizardStepId,
  values: ServiceProductFormValues,
  images: StandardProductImageEntry[],
  options?: { requireSeller?: boolean; hasSeller?: boolean },
): Record<string, string> {
  const errors: Record<string, string> = {};

  switch (step) {
    case 'basics': {
      if (options?.requireSeller && !options.hasSeller) {
        errors.sellerId = 'Select a seller';
      }
      if (!values.productName.trim()) {
        errors.productName = 'Required';
      }
      if (!values.description.trim()) {
        errors.description = 'Required';
      }
      break;
    }
    case 'catalog': {
      if (!values.categoryId) {
        errors.categoryId = 'Required';
      }
      if (!values.subCategoryId) {
        errors.subCategoryId = 'Required';
      }
      const uploadedCount = images.filter((image) => image.imageUrl || image.localUri).length;
      if (uploadedCount < SERVICE_MIN_IMAGES) {
        errors.images = `Add at least ${SERVICE_MIN_IMAGES} image`;
      }
      break;
    }
    case 'booking': {
      const duration = values.durationMinutes.trim();
      if (values.scheduleMode === 'fixed_dates') {
        const message = datesError(values);
        if (message) {
          errors.sessions = message;
        }
      } else if (values.priceType === 'hourly') {
        // The hours come from a list, so there is nothing to check.
      } else if (!duration) {
        errors.durationMinutes = 'Required';
      } else if (!INTEGER_PATTERN.test(duration)) {
        errors.durationMinutes = 'Use whole numbers only';
      } else if (Number(duration) < 15) {
        errors.durationMinutes = 'At least 15 minutes';
      }
      if (!values.serviceLocation) {
        errors.serviceLocation = 'Required';
      }
      Object.assign(errors, serviceAddOnsErrors(values.serviceAddOns));
      break;
    }
    case 'pricing': {
      const price = values.price.trim();
      if (!price) {
        errors.price = 'Required';
      } else if (!NUMERIC_PATTERN.test(price) || Number(price) <= 0) {
        errors.price = 'Enter a valid price';
      }
      if (values.currency !== 'cad' && !values.currencyPrice.trim()) {
        errors.currencyPrice = 'Required';
      }
      if (values.addDiscount) {
        const discount = values.discountCode.trim();
        if (!discount) {
          errors.discountCode = 'Enter the discount';
        } else if (
          !NUMERIC_PATTERN.test(discount) ||
          Number(discount) <= 0 ||
          Number(discount) >= 100
        ) {
          errors.discountCode = 'Enter a number above 0 and below 100';
        }
      }
      // The price comes after the dates, so an early bird discount can turn out too big here.
      if (values.scheduleMode === 'fixed_dates' && !Object.keys(errors).length) {
        const message = datesError(values);
        if (message) {
          errors[values.currency === 'cad' ? 'price' : 'currencyPrice'] = message;
        }
      }
      // Search fields are optional: the name and short description stand in (see the payload).
      break;
    }
    case 'review':
      break;
    default:
      break;
  }

  return errors;
}

export function validateServiceProductForm(
  values: ServiceProductFormValues,
  images: StandardProductImageEntry[],
  options?: { requireSeller?: boolean; hasSeller?: boolean },
): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const step of ['basics', 'catalog', 'booking', 'pricing'] as ServiceWizardStepId[]) {
    Object.assign(merged, validateServiceProductStep(step, values, images, options));
  }
  return merged;
}
