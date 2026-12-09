import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';

import { getStorefrontBaseUrl } from '../../../utils/storefrontUrl';

/**
 * Category images come from the API (`image` on GET /products/live-categories, edited by admins).
 * Nothing here is keyed by slug, so renaming a category or changing its slug never loses its image.
 * When a category has no image (or it fails to load) one generic bundled placeholder is used.
 */
export const CATEGORY_PLACEHOLDER_IMAGE: ImageSourcePropType = require('../../../assets/images/afoma-logo.png');

/**
 * Absolute URL for a category `image` value. Absolute URLs are kept as they are; storefront-relative
 * paths (e.g. "/assets/categoriesoverview/x.png") are served by the website, so they resolve
 * against the storefront origin.
 */
export function resolveCategoryImageUri(image: string | undefined | null): string | undefined {
  const trimmed = typeof image === 'string' ? image.trim() : '';
  if (!trimmed) {
    return undefined;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }

  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  // Encode spaces etc. unless the path is already percent-encoded.
  const encodedPath = /%[0-9a-f]{2}/i.test(path) ? path : encodeURI(path);
  return `${getStorefrontBaseUrl()}${encodedPath}`;
}

export interface CategoryImageState {
  source: ImageSourcePropType;
  /** True when no API image is available (or it failed to load) and the placeholder is shown. */
  isPlaceholder: boolean;
  onError: () => void;
}

/** Image source for a category / subcategory / child category, with placeholder fallback. */
export function useCategoryImage(image: string | undefined | null): CategoryImageState {
  const uri = useMemo(() => resolveCategoryImageUri(image), [image]);
  const [failedUri, setFailedUri] = useState<string | undefined>(undefined);

  useEffect(() => {
    setFailedUri(undefined);
  }, [uri]);

  const onError = useCallback(() => {
    setFailedUri(uri);
  }, [uri]);

  return useMemo(() => {
    if (uri && failedUri !== uri) {
      return { source: { uri }, isPlaceholder: false, onError };
    }

    return { source: CATEGORY_PLACEHOLDER_IMAGE, isPlaceholder: true, onError };
  }, [failedUri, onError, uri]);
}
