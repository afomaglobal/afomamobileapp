import { getStorefrontBaseUrl } from '../../../utils/storefrontUrl';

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
