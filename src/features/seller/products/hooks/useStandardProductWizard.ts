import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AdminProductAiPrefill } from '../../../admin/product-management/types/adminProductAiPrefill';
import { aiValuesForForm } from '../utils/aiListingValues';

import { getErrorMessage } from '../../../../services/api/errors';
import {
  canSubmitProductForReview,
  getSellerProductById,
  submitProductForReview,
  updateProduct,
} from '../api/sellerProductsApi';
import { createProductWithTierGate } from '../utils/createProductWithTierGate';
import {
  getProductTierUserMessage,
  parseProductTierError,
  getSellerListingErrorMessage,
} from '../utils/productTierErrors';
import { convertToCadPrice, fetchCurrencyRateToCad } from '../services/currencyRateService';
import {
  createEmptyStandardProductForm,
  type StandardProductFormValues,
} from '../types/standardProductForm';
import { buildStandardProductPayload } from '../utils/standardProductPayload';
import {
  STANDARD_PRODUCT_MIN_IMAGES,
  STANDARD_WIZARD_STEPS,
  type StandardWizardStepId,
} from '../utils/standardProductConstants';
import {
  validateStandardProductForm,
  validateStandardProductStep,
} from '../utils/standardProductValidation';
import {
  mapImagesFromProduct,
  mapProductToStandardForm,
  resolveEditProductStatus,
} from '../utils/productFormMappers';
import {
  cleanPriceInput,
  getEnteredPriceInput,
  resolveCadPricing,
  type SavedListingPrice,
} from '../utils/listingPrice';
import { invalidateMarketplaceCatalog } from '../../../../services/cache/marketplaceCatalogInvalidation';
import { useProductImages } from './useProductImages';
import type { StandardProductImageEntry } from '../types/standardProductForm';
import { listingImagesError } from '../utils/listingImageRules';
import { listingCurrencyChoices, listingFormSnapshot } from '../utils/listingFormRules';

export function useStandardProductWizard(sellerId?: string, productId?: string) {
  const [values, setValues] = useState<StandardProductFormValues>(createEmptyStandardProductForm);
  const {
    images,
    uploadedImageCount,
    imageError,
    setImageError,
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [currencyRate, setCurrencyRate] = useState(1);
  const savedPriceRef = useRef<SavedListingPrice | null>(null);
  /** The listing's currency as saved; undefined for a new listing (always NGN). */
  const [savedCurrency, setSavedCurrency] = useState<string | undefined>();
  const currencyChoices = useMemo(() => listingCurrencyChoices(savedCurrency), [savedCurrency]);
  const [disapprovalReasons, setDisapprovalReasons] = useState<string[]>([]);
  /** The form as opened or last saved, to warn before leaving with changes. */
  const [baseline, setBaseline] = useState(() =>
    listingFormSnapshot(createEmptyStandardProductForm(), []),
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
      if (prefill.standardValues) {
        setValues((current) => ({ ...current, ...aiValuesForForm(prefill.standardValues!, isEditMode) }));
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
  const canSubmit = canSubmitProductForReview(productStatus);

  const currentStep = STANDARD_WIZARD_STEPS[stepIndex];
  const isLastStep = stepIndex === STANDARD_WIZARD_STEPS.length - 1;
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

        const form = mapProductToStandardForm(product);
        form.currencyPrice = getEnteredPriceInput(product, form.currency, product.currencyRate);
        savedPriceRef.current = {
          currency: form.currency,
          currencyPrice: form.currencyPrice,
          price: product.price,
          currencyRate: product.currencyRate,
        };
        setValues(form);
        savedImagesRef.current = mapImagesFromProduct(product);
        setImagesFromEntries(savedImagesRef.current);
        setBaseline(listingFormSnapshot(form, savedImagesRef.current));
        setSavedCurrency(product.currency ?? '');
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
    <K extends keyof StandardProductFormValues>(field: K, nextValue: StandardProductFormValues[K]) => {
      setValues((current) => {
        const next = { ...current, [field]: nextValue };

        if (field === 'currency') {
          next.currencyPrice = '';
          next.price = '';
        }

        if (field === 'currencyPrice' && typeof nextValue === 'string' && next.currency !== 'cad') {
          next.currencyPrice = cleanPriceInput(nextValue);
          next.price = convertToCadPrice(next.currencyPrice, currencyRate);
        }

        return next;
      });

      setFieldErrors((current) => {
        if (!(field in current) && field !== 'currencyPrice') {
          return current;
        }

        const next = { ...current };
        delete next[field as string];
        if (field === 'currencyPrice') {
          delete next.price;
        }
        return next;
      });
    },
    [currencyRate],
  );

  const validateCurrentStep = useCallback(() => {
    const errors = validateStandardProductStep(currentStep.id, values, images, savedImagesRef.current);
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }, [currentStep.id, images, values]);

  const goNext = useCallback(() => {
    if (!validateCurrentStep()) {
      return false;
    }

    setStepIndex((index) => Math.min(index + 1, STANDARD_WIZARD_STEPS.length - 1));
    return true;
  }, [validateCurrentStep]);

  const goBack = useCallback(() => {
    setStepIndex((index) => Math.max(index - 1, 0));
  }, []);

  const goToStep = useCallback((stepId: StandardWizardStepId) => {
    const index = STANDARD_WIZARD_STEPS.findIndex((step) => step.id === stepId);
    if (index >= 0) {
      setStepIndex(index);
    }
  }, []);

  const uploadPendingImagesWithError = useCallback(async () => {
    try {
      return await uploadPendingImages(images);
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Failed to upload images'));
      throw err;
    }
  }, [images, uploadPendingImages]);

  const addImage = useCallback(async () => {
    setSaveError(null);
    await addImageFromPicker(values.productName.trim());
  }, [addImageFromPicker, values.productName]);

  const saveProduct = useCallback(async () => {
    if (!sellerId) {
      setSaveError('Seller ID unavailable. Sign in again and retry.');
      return null;
    }

    const errors = validateStandardProductForm(values, images, savedImagesRef.current);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setSaveError('Please fix the highlighted fields before saving.');
      return null;
    }

    setIsSaving(true);
    setSaveError(null);
    setSubmitError(null);

    try {
      const pricing = await resolveCadPricing(values, savedPriceRef.current);
      const readyImages = await uploadPendingImagesWithError();
      const uploadedImages = readyImages.filter((image) => image.imageUrl && image.fileName);

      const uploadedError = listingImagesError(
        STANDARD_PRODUCT_MIN_IMAGES,
        uploadedImages,
        savedImagesRef.current,
      );
      if (uploadedError) {
        throw new Error(uploadedError);
      }

      const payload = buildStandardProductPayload(
        { ...values, price: pricing.price },
        readyImages,
        sellerId,
        pricing.currencyRate,
      );
      const editId = savedProductId ?? productId;

      if (editId) {
        payload.productStatus = resolveEditProductStatus(productStatus);
      }

      const product = editId
        ? await updateProduct(editId, payload)
        : await createProductWithTierGate(payload);
      const nextProductId = product._id;

      if (!nextProductId) {
        throw new Error('Product saved but no ID returned');
      }

      savedImagesRef.current = readyImages;
      setBaseline(listingFormSnapshot(values, readyImages));
      setSavedProductId(nextProductId);
      setProductStatus(product.productStatus ?? (editId ? resolveEditProductStatus(productStatus) : 'Draft'));
      setSaveSuccessMessage(editId ? 'Product updated.' : 'Product saved as draft.');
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
    uploadPendingImagesWithError,
    values,
  ]);

  /** Saves what is on the form first, then sends it for approval (web ProductForm). */
  const submitForReview = useCallback(async () => {
    if (!canSubmitProductForReview(productStatus)) {
      setSubmitError('This product cannot be submitted for review in its current status.');
      return false;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const targetId = await saveProduct();
      if (!targetId) {
        return false;
      }
      await submitProductForReview(targetId);
      setProductStatus('Review');
      setSaveSuccessMessage('Product submitted for approval.');
      return true;
    } catch (err) {
      setSubmitError(getSellerListingErrorMessage(err, 'Failed to submit product for review'));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, [productStatus, saveProduct]);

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
    isSubmitting,
    canSubmit,
    saveError: saveError ?? imageError,
    submitError,
    saveSuccessMessage,
    currencyChoices,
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
    submitForReview,
    setSaveError,
    setSubmitError,
  };
}
