import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AdminProductAiPrefill } from '../../../admin/product-management/types/adminProductAiPrefill';
import { aiValuesForForm } from '../utils/aiListingValues';

import { getErrorMessage } from '../../../../services/api/errors';
import {
  getSellerProductById,
  updateProduct,
} from '../api/sellerProductsApi';
import { createProductWithTierGate } from '../utils/createProductWithTierGate';
import {
  getProductTierUserMessage,
  getSellerListingErrorMessage,
  parseProductTierError,
} from '../utils/productTierErrors';
import { fetchCurrencyRateToCad } from '../services/currencyRateService';
import {
  createEmptyCustomizableProductForm,
  type CustomizableProductFormValues,
} from '../types/customizableProductForm';
import { resolveListingRate } from '../utils/listingPrice';
import { buildCustomizableProductPayload } from '../utils/customizableProductPayload';
import {
  CUSTOMIZABLE_WIZARD_STEPS,
  type CustomizableWizardStepId,
} from '../utils/productTypeConstants';
import {
  validateCustomizableProductForm,
  validateCustomizableProductStep,
} from '../utils/customizableProductValidation';
import {
  mapImagesFromProduct,
  mapProductToCustomizableForm,
  resolveEditProductStatus,
} from '../utils/productFormMappers';
import { invalidateMarketplaceCatalog } from '../../../../services/cache/marketplaceCatalogInvalidation';
import { useProductImages } from './useProductImages';
import {
  listingCurrencyChoices,
  listingFormSnapshot,
  savedListingCurrency,
} from '../utils/listingFormRules';
import type { StandardProductImageEntry } from '../types/standardProductForm';

export function useCustomizableProductWizard(sellerId?: string, productId?: string) {
  const [values, setValues] = useState<CustomizableProductFormValues>(createEmptyCustomizableProductForm);
  const {
    images,
    uploadedImageCount,
    imageError,
    setImagesFromEntries,
    uploadPendingImages,
    addImageFromPicker,
    removeImage,
    moveImage,
    updateImageAltText,
    imageUploadSheetProps,
  } = useProductImages();
  const [stepIndex, setStepIndex] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  /** The listing's photos as last loaded or saved: an older listing may keep fewer than the minimum. */
  const savedImagesRef = useRef<StandardProductImageEntry[]>([]);
  const [savedProductId, setSavedProductId] = useState<string | null>(productId ?? null);
  const [productStatus, setProductStatus] = useState<string | undefined>();
  const [isLoadingProduct, setIsLoadingProduct] = useState(Boolean(productId));
  const [loadProductError, setLoadProductError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [currencyRate, setCurrencyRate] = useState(1);
  const savedRateRef = useRef<{ currency: string; currencyRate: unknown } | null>(null);
  /** The listing's currency as saved; undefined for a new listing (always NGN). */
  const [savedCurrency, setSavedCurrency] = useState<string | undefined>();
  const currencyChoices = useMemo(() => listingCurrencyChoices(savedCurrency), [savedCurrency]);
  const [hasVariations, setHasVariations] = useState(false);
  const [disapprovalReasons, setDisapprovalReasons] = useState<string[]>([]);
  /** The form as opened or last saved, to warn before leaving with changes. */
  const [baseline, setBaseline] = useState(() =>
    listingFormSnapshot(createEmptyCustomizableProductForm(), []),
  );

  const isEditMode = Boolean(productId);

  /**
   * Fill the form from the AI listing helper (same as the web "Edit Listing" AI modal). New photos
   * replace the empty list on a new listing; on an existing listing they are added after the
   * current photos, so nothing the seller already uploaded is lost.
   */
  const imagesRef = useRef(images);
  imagesRef.current = images;
  const applyAiPrefill = useCallback(
    (prefill: AdminProductAiPrefill) => {
      if (prefill.customizableValues) {
        setValues((current) => ({ ...current, ...aiValuesForForm(prefill.customizableValues!, isEditMode) }));
      }
      if (prefill.images.length > 0) {
        if (isEditMode) {
          const current = imagesRef.current;
          const known = new Set(current.map((entry) => entry.imageUrl ?? entry.localUri));
          const added = prefill.images.filter(
            (entry) => !known.has(entry.imageUrl ?? entry.localUri),
          );
          setImagesFromEntries([...current, ...added]);
        } else {
          setImagesFromEntries(prefill.images);
        }
      }
    },
    [isEditMode, setImagesFromEntries],
  );
  const currentStep = CUSTOMIZABLE_WIZARD_STEPS[stepIndex];
  const isLastStep = stepIndex === CUSTOMIZABLE_WIZARD_STEPS.length - 1;
  const isFirstStep = stepIndex === 0;

  useEffect(() => {
    if (!productId) {
      return;
    }

    let cancelled = false;

    const loadProduct = async () => {
      setIsLoadingProduct(true);
      setLoadProductError(null);

      try {
        const product = await getSellerProductById(productId);
        if (cancelled) {
          return;
        }

        const form = mapProductToCustomizableForm(product);
        savedRateRef.current = { currency: form.currency, currencyRate: product.currencyRate };
        setValues(form);
        savedImagesRef.current = mapImagesFromProduct(product);
        setImagesFromEntries(savedImagesRef.current);
        setBaseline(listingFormSnapshot(form, savedImagesRef.current));
        setSavedCurrency(product.currency ?? '');
        setHasVariations((product.variations?.length ?? 0) > 0);
        setDisapprovalReasons(
          product.productStatus === 'Disapproved' ? product.disapprovalReasons ?? [] : [],
        );
        setProductStatus(product.productStatus);
        setSavedProductId(product._id ?? productId);
        if (product.currencyRate) {
          setCurrencyRate(product.currencyRate);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadProductError(getErrorMessage(err, 'Failed to load product'));
        }
      } finally {
        if (!cancelled) {
          setIsLoadingProduct(false);
        }
      }
    };

    void loadProduct();

    return () => {
      cancelled = true;
    };
  }, [productId, setImagesFromEntries]);

  useEffect(() => {
    let cancelled = false;

    const syncRate = async () => {
      if (!values.currency || values.currency === 'cad') {
        setCurrencyRate(1);
        return;
      }

      const rate = await fetchCurrencyRateToCad(values.currency);
      if (!cancelled) {
        setCurrencyRate(rate ?? 1);
      }
    };

    void syncRate();

    return () => {
      cancelled = true;
    };
  }, [values.currency]);

  const updateField = useCallback(
    <K extends keyof CustomizableProductFormValues>(
      field: K,
      nextValue: CustomizableProductFormValues[K],
    ) => {
      setValues((current) => ({ ...current, [field]: nextValue }));

      setFieldErrors((current) => {
        if (!(field in current)) {
          return current;
        }

        const next = { ...current };
        delete next[field as string];
        return next;
      });
    },
    [],
  );

  const validateCurrentStep = useCallback(() => {
    const errors = validateCustomizableProductStep(currentStep.id, values, images, savedImagesRef.current);
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }, [currentStep.id, images, values]);

  const goNext = useCallback(() => {
    if (!validateCurrentStep()) {
      return false;
    }

    setStepIndex((index) => Math.min(index + 1, CUSTOMIZABLE_WIZARD_STEPS.length - 1));
    return true;
  }, [validateCurrentStep]);

  const goBack = useCallback(() => {
    setStepIndex((index) => Math.max(index - 1, 0));
  }, []);

  const goToStep = useCallback((stepId: CustomizableWizardStepId) => {
    const index = CUSTOMIZABLE_WIZARD_STEPS.findIndex((step) => step.id === stepId);
    if (index >= 0) {
      setStepIndex(index);
    }
  }, []);

  const addImage = useCallback(async () => {
    setSaveError(null);
    await addImageFromPicker(values.productName.trim());
  }, [addImageFromPicker, values.productName]);

  const saveProduct = useCallback(async () => {
    if (!sellerId) {
      setSaveError('Seller ID unavailable. Sign in again and retry.');
      return null;
    }

    const errors = validateCustomizableProductForm(values, images, savedImagesRef.current);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setSaveError('Please fix the highlighted fields before saving.');
      return null;
    }

    setIsSaving(true);
    setSaveError(null);

    try {
      const rate = await resolveListingRate(values.currency || 'ngn', savedRateRef.current);
      const readyImages = await uploadPendingImages(images);
      const editId = savedProductId ?? productId;
      const payload = buildCustomizableProductPayload(
        values,
        readyImages,
        sellerId,
        rate,
        editId ? resolveEditProductStatus(productStatus) : undefined,
      );

      const product = editId
        ? await updateProduct(editId, payload)
        : await createProductWithTierGate(payload);
      const nextProductId = product._id;

      if (!nextProductId) {
        throw new Error('Product saved but no ID returned');
      }

      savedImagesRef.current = readyImages;
      setBaseline(listingFormSnapshot(values, readyImages));
      if (savedCurrency !== undefined) {
        setSavedCurrency(values.currency);
      }
      setSavedProductId(nextProductId);
      setProductStatus(product.productStatus ?? (editId ? resolveEditProductStatus(productStatus) : 'Draft'));
      setSaveSuccessMessage(editId ? 'Product updated.' : 'Base product saved. Continue to variations.');
      invalidateMarketplaceCatalog({
        productId: nextProductId,
        productSlug: product.slug,
      });
      return nextProductId;
    } catch (err) {
      const tierError = parseProductTierError(err);
      setSaveError(
        tierError
          ? getProductTierUserMessage(tierError)
          : getSellerListingErrorMessage(err, 'Failed to save product'),
      );
      return null;
    } finally {
      setIsSaving(false);
    }
  }, [
    images,
    productId,
    productStatus,
    savedProductId,
    sellerId,
    savedCurrency,
    uploadPendingImages,
    values,
  ]);

  return {
    applyAiPrefill,
    values,
    images,
    uploadedImageCount,
    stepIndex,
    currentStep,
    isFirstStep,
    isLastStep,
    fieldErrors,
    savedProductId,
    productStatus,
    isEditMode,
    isLoadingProduct,
    loadProductError,
    isSaving,
    saveError: saveError ?? imageError,
    saveSuccessMessage,
    currencyChoices,
    /** The currency changed on a listing with options: their prices are typed again. */
    pricesNeedRetyping:
      hasVariations && savedCurrency !== undefined && savedListingCurrency(savedCurrency) !== values.currency,
    currencyRate,
    disapprovalReasons,
    isDirty: listingFormSnapshot(values, images) !== baseline,
    updateField,
    goNext,
    goBack,
    goToStep,
    addImageFromPicker: addImage,
    removeImage,
    moveImage,
    updateImageAltText,
    imageUploadSheetProps,
    saveProduct,
    setSaveError,
  };
}
