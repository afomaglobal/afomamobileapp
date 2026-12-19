import type { StandardProductImageEntry } from '../types/standardProductForm';

const urls = (images: StandardProductImageEntry[]) =>
  images
    .map((image) => image.imageUrl ?? '')
    .filter(Boolean)
    .sort();

/**
 * Why a listing can't be saved with these photos (undefined when it can). An older listing with
 * fewer photos can still be edited while its photos (`savedImages`) stay the same. The server
 * checks the same rule.
 */
export function listingImagesError(
  minImages: number,
  images: StandardProductImageEntry[],
  savedImages: StandardProductImageEntry[] = [],
): string | undefined {
  const current = urls(images);
  if (current.length >= minImages) {
    return undefined;
  }
  if (current.length > 0 && current.join('\n') === urls(savedImages).join('\n')) {
    return undefined;
  }
  return `At least ${minImages} images are required`;
}
