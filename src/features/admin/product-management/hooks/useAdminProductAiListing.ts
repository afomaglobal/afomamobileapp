import { useCallback, useRef, useState } from 'react';

import { getErrorMessage } from '../../../../services/api/errors';
import { useImageUploadSourceSheet } from '../../../../hooks/useImageUploadSourceSheet';
import { NO_IMAGE_CROP } from '../../../../utils/imageCropPresets';
import {
  getAdminAiListingMinImages,
  mergeAdminAiPrefillImagesWithAltSuggestions,
  requestAdminAiListingFromImages,
  requestAdminAiListingFromKeywords,
  uploadAdminAiPrefillImages,
} from '../api/adminProductAiListingApi';
import { stashAdminProductAiPrefill } from '../state/adminProductAiPrefill';
import type {
  AdminProductAiListingType,
  AdminProductAiLocalImage,
  AdminProductAiPrefill,
} from '../types/adminProductAiPrefill';
import { buildAdminProductAiPrefill } from '../utils/adminProductAiListingMap';
import { aiListingMode } from '../../../seller/products/utils/listingFormRules';

function createLocalImageId(): string {
  return `local-ai-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useAdminProductAiListing(productType: AdminProductAiListingType, sellerId?: string) {
  const [images, setImages] = useState<AdminProductAiLocalImage[]>([]);
  /** Optional words about the listing: alone (no photos) or with the photos. */
  const [keywords, setKeywords] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const imageUploadSheet = useImageUploadSourceSheet();

  const minImages = getAdminAiListingMinImages(productType);
  const mode = aiListingMode(images.length, keywords, minImages);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const clearWarning = useCallback(() => {
    setWarning(null);
  }, []);

  const addImagesFromPicker = useCallback(async () => {
    setError(null);

    const { assets, error: pickError } = await imageUploadSheet.pickImages({
      title: 'Add product photos',
      subtitle: 'Choose up to 8 photos from your library. Batch upload skips crop.',
      libraryLabel: 'Choose from library',
      showCamera: false,
      selectionLimit: 8,
      crop: NO_IMAGE_CROP,
    });

    if (pickError) {
      setError(pickError);
      return;
    }

    if (!assets.length) {
      return;
    }

    const nextImages = assets.map((asset, index) => ({
      id: createLocalImageId() + index,
      uri: asset.uri,
      mimeType: asset.mimeType,
      fileName: asset.fileName ?? `ai-photo-${Date.now()}-${index + 1}.jpg`,
    }));

    setImages((current) => [...current, ...nextImages].slice(0, 8));
  }, [imageUploadSheet]);

  const removeImage = useCallback((imageId: string) => {
    setImages((current) => current.filter((image) => image.id !== imageId));
  }, []);

  const cancelGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
  }, []);

  const generatePrefill = useCallback(async (): Promise<AdminProductAiPrefill | null> => {
    if (isGenerating) {
      return null;
    }

    if (!mode) {
      setError(
        images.length
          ? `Add at least ${minImages} photo${minImages === 1 ? '' : 's'}, or remove them and use keywords only.`
          : `Add at least ${minImages} photo${minImages === 1 ? '' : 's'}, or type a few keywords.`,
      );
      return null;
    }

    setIsGenerating(true);
    setError(null);
    setWarning(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const listing =
        mode === 'keywords'
          ? await requestAdminAiListingFromKeywords(keywords, productType, controller.signal)
          : await requestAdminAiListingFromImages(images, productType, controller.signal, keywords);

      if (!listing.product_title?.trim()) {
        setError(
          mode === 'keywords'
            ? 'Could not generate listing. Try different keywords.'
            : 'Could not generate listing. Try different photos.',
        );
        return null;
      }

      const uploadedImages = images.length ? await uploadAdminAiPrefillImages(images) : [];
      const prefillImages = mergeAdminAiPrefillImagesWithAltSuggestions(
        uploadedImages,
        listing.imageAltSuggestions,
      );

      if (prefillImages.length < images.length) {
        setWarning(
          prefillImages.length === 0
            ? 'Listing ready, but photos could not be saved. Re-upload images in the wizard.'
            : `${images.length - prefillImages.length} photo(s) could not be saved. Re-upload any missing images in the wizard.`,
        );
      }

      const prefill = await buildAdminProductAiPrefill(
        productType,
        listing,
        prefillImages,
        sellerId,
      );

      if (!prefill) {
        setError('Could not map AI listing into the product form.');
        return null;
      }

      stashAdminProductAiPrefill(prefill);
      return prefill;
    } catch (err) {
      setError(getErrorMessage(err, 'Could not generate listing.'));
      return null;
    } finally {
      abortRef.current = null;
      setIsGenerating(false);
    }
  }, [images, isGenerating, keywords, minImages, mode, productType, sellerId]);

  return {
    images,
    minImages,
    keywords,
    setKeywords,
    canGenerate: mode !== null,
    isGenerating,
    error,
    warning,
    addImagesFromPicker,
    removeImage,
    generatePrefill,
    cancelGeneration,
    clearError,
    clearWarning,
    imageUploadSheetProps: imageUploadSheet.sheetProps,
  };
}
