import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';

import { resolveCategoryImageUri } from './categoryImageUri';

export { resolveCategoryImageUri };

/**
 * Category images come from the API (`image` on GET /products/live-categories, edited by admins).
 * Without one, the same pictures as on the website are used (see categoryPictures.ts), and when there
 * is none of those either (or they fail to load) one generic bundled placeholder.
 */
export const CATEGORY_PLACEHOLDER_IMAGE: ImageSourcePropType = require('../../../assets/images/afoma-logo.png');

export interface CategoryImageState {
  source: ImageSourcePropType;
  /** True when no API image is available (or it failed to load) and the placeholder is shown. */
  isPlaceholder: boolean;
  onError: () => void;
}

/**
 * Image source for a category / subcategory / child category. Given several pictures, the next one is
 * shown when one won't load; after the last, the placeholder.
 */
export function useCategoryImage(
  image: string | readonly string[] | undefined | null,
): CategoryImageState {
  const pictures = (typeof image === 'string' ? [image] : image ?? []).join('\n');
  const uris = useMemo(
    () => pictures.split('\n').map(resolveCategoryImageUri).filter(Boolean),
    [pictures],
  );
  const [failedUris, setFailedUris] = useState<readonly string[]>([]);
  const uri = uris.find((candidate) => candidate && !failedUris.includes(candidate));

  useEffect(() => {
    setFailedUris([]);
  }, [uris]);

  const onError = useCallback(() => {
    if (uri) setFailedUris((failed) => [...failed, uri]);
  }, [uri]);

  return useMemo(() => {
    if (uri) {
      return { source: { uri }, isPlaceholder: false, onError };
    }

    return { source: CATEGORY_PLACEHOLDER_IMAGE, isPlaceholder: true, onError };
  }, [onError, uri]);
}
