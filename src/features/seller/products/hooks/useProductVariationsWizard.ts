import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { ProductVariation } from '../../../../services/types/product';
import { getErrorMessage } from '../../../../services/api/errors';
import { getSellerListingErrorMessage } from '../utils/productTierErrors';
import {
  canSubmitProductForReview,
  getSellerGlobalAttributes,
  getSellerProductById,
  submitProductForReview,
  updateProductVariations,
} from '../api/sellerProductsApi';
import {
  createEmptyVariationRow,
  type VariationRow,
} from '../types/customizableProductForm';
import { validateVariationRows } from '../utils/customizableProductValidation';
import {
  DUPLICATE_VARIATION_MESSAGE,
  normalizeVariationInventory,
  savedListingCurrency,
  variationPhoto,
} from '../utils/listingFormRules';
import {
  calculateCadPricing,
  cleanPriceInput,
  getEnteredPriceInput,
  isCadCurrency,
  loadRateForSave,
  type SavedListingPrice,
} from '../utils/listingPrice';
import {
  planAttributeToggle,
  reshapeVariationRowsForAttributes,
  VARIATION_META_KEYS,
  type AttributeTogglePlan,
} from '../utils/variationAttributes';
import { mergeRowErrors, useVariationPackageSpecs } from './useVariationPackageSpecs';

function mapVariationsToRows(
  variations: ProductVariation[],
  attributeNames: string[],
  currency: string,
  currencyRate: unknown,
): VariationRow[] {
  return variations.map((variation, index) => {
    const row = createEmptyVariationRow(attributeNames);
    row.id = `variation-loaded-${index}`;

    attributeNames.forEach((attribute) => {
      row[attribute] = String(variation[attribute] ?? '');
    });

    row.inventory = normalizeVariationInventory(variation.inventory);
    row.quantity = variation.quantity != null ? String(variation.quantity) : '';
    row.price = variation.price != null ? String(variation.price) : '';
    row.currencyPrice = getEnteredPriceInput(variation, currency, currencyRate);
    row.image =
      typeof variation.image === 'string'
        ? variation.image
        : variation.image?.imageUrl ?? '';

    return row;
  });
}

function mapRowsToPayload(
  rows: VariationRow[],
  attributeNames: string[],
  productImageUrls: string[],
  savedVariationImages: string[],
): ProductVariation[] {
  return rows.map((row) => {
    const payload: ProductVariation = {
      // Saved the way the server and the website keep it; the server sets it from the quantity too.
      inventory: normalizeVariationInventory(row.inventory) === 'Out of Stock' ? 'OutOffStock' : 'InStock',
      quantity: row.quantity ? Number(row.quantity) : undefined,
      price: row.price ? Number(row.price) : undefined,
      currencyPrice: row.currencyPrice ? Number(row.currencyPrice) : undefined,
      image: variationPhoto(row.image, productImageUrls, savedVariationImages),
    };

    attributeNames.forEach((attribute) => {
      payload[attribute] = row[attribute];
    });

    return payload;
  });
}

function inferAttributesFromVariations(variations: ProductVariation[]): string[] {
  if (!variations.length) {
    return [];
  }

  return Object.keys(variations[0]).filter((key) => !VARIATION_META_KEYS.has(key));
}

export function useProductVariationsWizard(
  sellerId?: string,
  productId?: string,
  clearPrices = false,
) {
  const [productName, setProductName] = useState('');
  const [productStatus, setProductStatus] = useState<string | undefined>();
  const [productCurrency, setProductCurrency] = useState('ngn');
  /** Option photos as loaded: an older one may not be on the listing, and stays. */
  const savedVariationImagesRef = useRef<string[]>([]);
  /** Prices as loaded, by row id. */
  const savedPricesRef = useRef<Record<string, SavedListingPrice>>({});
  const [productImages, setProductImages] = useState<Array<{ imageUrl?: string; altText?: string }>>(
    [],
  );
  const [availableAttributes, setAvailableAttributes] = useState<string[]>([]);
  const [selectedAttributes, setSelectedAttributes] = useState<string[]>([]);
  const [rows, setRows] = useState<VariationRow[]>([]);
  const [rowErrors, setRowErrors] = useState<Record<number, Record<string, string>>>({});
  const [isLoading, setIsLoading] = useState(Boolean(productId));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const packageSpecs = useVariationPackageSpecs();
  const { loadFromProduct: loadPackageSpecs } = packageSpecs;

  const imageOptions = useMemo(
    () =>
      productImages
        .filter((image) => image.imageUrl)
        .map((image) => ({
          label: image.altText?.trim() || 'Product image',
          value: image.imageUrl!,
        })),
    [productImages],
  );

  const hasCurrency = !isCadCurrency(productCurrency);
  const hasImages = imageOptions.length > 0;
  const canSubmit = canSubmitProductForReview(productStatus);

  useEffect(() => {
    if (!productId || !sellerId) {
      return;
    }

    let cancelled = false;

    const load = async () => {
      setIsLoading(true);
      setLoadError(null);

      try {
        // The attribute list is loaded on its own: when it fails the saved options still open.
        const [product, attributes] = await Promise.all([
          getSellerProductById(productId),
          getSellerGlobalAttributes(sellerId).catch(() => [] as string[]),
        ]);

        if (cancelled) {
          return;
        }

        setProductName(product.productName ?? '');
        setProductStatus(product.productStatus);
        const currency = savedListingCurrency(product.currency);
        setProductCurrency(currency);
        setProductImages(product.images ?? []);
        setAvailableAttributes(attributes);

        const existingVariations = product.variations ?? [];
        const inferredAttributes = inferAttributesFromVariations(existingVariations);
        setSelectedAttributes(inferredAttributes);
        const mappedRows = mapVariationsToRows(
          existingVariations,
          inferredAttributes,
          currency,
          product.currencyRate,
        );
        savedVariationImagesRef.current = mappedRows.map((row) => row.image).filter(Boolean);
        // After a currency change the old prices are in the other currency: typed again (web ProductForm).
        const loadedRows = clearPrices
          ? mappedRows.map((row) => ({ ...row, price: '', currencyPrice: '' }))
          : mappedRows;
        if (clearPrices && loadedRows.length) {
          setSaveError(`Enter each price again in ${currency.toUpperCase()}.`);
        }
        savedPricesRef.current = clearPrices ? {} : Object.fromEntries(
          loadedRows.map((row) => [
            row.id,
            {
              currency,
              currencyPrice: row.currencyPrice,
              price: row.price,
              currencyRate: product.currencyRate,
            },
          ]),
        );
        setRows(loadedRows);
        loadPackageSpecs(product, loadedRows, inferredAttributes);
      } catch (err) {
        if (!cancelled) {
          setLoadError(getErrorMessage(err, 'Failed to load product variations'));
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [clearPrices, loadPackageSpecs, productId, sellerId]);

  const planToggleAttribute = useCallback(
    (attribute: string): AttributeTogglePlan =>
      planAttributeToggle(attribute, selectedAttributes, rows),
    [rows, selectedAttributes],
  );

  const applyAttributeSelection = useCallback((nextSelectedAttributes: string[]) => {
    setSelectedAttributes(nextSelectedAttributes);
    setRows((current) => reshapeVariationRowsForAttributes(current, nextSelectedAttributes));
    setRowErrors({});
    setSaveError(null);
  }, []);

  const addRow = useCallback(() => {
    if (!selectedAttributes.length) {
      setSaveError('Select at least one attribute before adding a variation row.');
      return;
    }

    setRows((current) => [...current, createEmptyVariationRow(selectedAttributes)]);
    setSaveError(null);
  }, [selectedAttributes]);

  const removeRow = useCallback((rowId: string) => {
    setRows((current) => current.filter((row) => row.id !== rowId));
    setRowErrors({});
  }, []);

  const updateRowField = useCallback((rowId: string, field: string, value: string) => {
    setRows((current) =>
      current.map((row) => {
        if (row.id !== rowId) {
          return row;
        }

        const next = {
          ...row,
          [field]: field === 'currencyPrice' ? cleanPriceInput(value) : value,
        };
        if (field === 'inventory' && value === 'Out of Stock') {
          next.quantity = '';
        }

        return next;
      }),
    );
  }, []);

  const saveVariations = useCallback(async () => {
    if (!productId) {
      setSaveError('Product ID unavailable.');
      return false;
    }

    if (!selectedAttributes.length) {
      setSaveError('Select at least one attribute.');
      return false;
    }

    if (!rows.length) {
      setSaveError('Add at least one variation row.');
      return false;
    }

    // The CAD price is worked out below, so only the visible price is checked here.
    const rowsToCheck = hasCurrency
      ? rows.map((row) => ({ ...row, price: row.currencyPrice }))
      : rows;
    const errors = mergeRowErrors(
      validateVariationRows(rowsToCheck, selectedAttributes, hasCurrency, hasImages),
      packageSpecs.rowErrors(rows),
    );
    setRowErrors(errors);
    const sharedSpecOk = packageSpecs.validateShared();
    if (Object.keys(errors).length > 0 || !sharedSpecOk) {
      const duplicate = Object.values(errors).some((rowError) =>
        Object.values(rowError).includes(DUPLICATE_VARIATION_MESSAGE),
      );
      setSaveError(duplicate ? DUPLICATE_VARIATION_MESSAGE : 'Please fix the highlighted variation fields.');
      return false;
    }

    setIsSaving(true);
    setSaveError(null);
    setSubmitError(null);

    try {
      const liveRate = hasCurrency ? await loadRateForSave(productCurrency) : 1;
      const pricedRows = rows.map((row) => ({
        ...row,
        price: calculateCadPricing(
          { currency: productCurrency, currencyPrice: row.currencyPrice, price: row.price },
          liveRate,
          savedPricesRef.current[row.id],
        ).price,
      }));
      await updateProductVariations(
        productId,
        packageSpecs.withSpecs(
          mapRowsToPayload(
            pricedRows,
            selectedAttributes,
            imageOptions.map((option) => option.value),
            savedVariationImagesRef.current,
          ),
          pricedRows,
        ),
        packageSpecs.saveFields(),
      );
      setSaveSuccessMessage('Variations saved.');
      return true;
    } catch (err) {
      setSaveError(getSellerListingErrorMessage(err, 'Failed to save variations'));
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [hasCurrency, hasImages, imageOptions, packageSpecs, productCurrency, productId, rows, selectedAttributes]);

  const submitForReview = useCallback(async () => {
    if (!productId) {
      setSubmitError('Product ID unavailable.');
      return false;
    }

    if (!canSubmitProductForReview(productStatus)) {
      setSubmitError('This product cannot be submitted for review in its current status.');
      return false;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await submitProductForReview(productId);
      setProductStatus('Review');
      setSaveSuccessMessage('Product submitted for approval.');
      return true;
    } catch (err) {
      setSubmitError(getSellerListingErrorMessage(err, 'Failed to submit product for review'));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, [productId, productStatus]);

  const refreshAttributes = useCallback(async () => {
    if (!sellerId) {
      return;
    }

    try {
      const attributes = await getSellerGlobalAttributes(sellerId);
      setAvailableAttributes(attributes);
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Failed to refresh attributes'));
    }
  }, [sellerId]);

  return {
    productName,
    productStatus,
    availableAttributes,
    selectedAttributes,
    rows,
    rowErrors,
    imageOptions,
    hasCurrency,
    productCurrency,
    isLoading,
    loadError,
    isSaving,
    isSubmitting,
    canSubmit,
    saveError,
    submitError,
    saveSuccessMessage,
    planToggleAttribute,
    applyAttributeSelection,
    addRow,
    removeRow,
    updateRowField,
    saveVariations,
    submitForReview,
    refreshAttributes,
    packageSpecs,
    setSaveError,
    setSubmitError,
  };
}
