import type { Category } from '../../../services/types/category';

/** Old, small pictures that came with the website; anything else in `image` was set by an admin. */
const OLD_COLLAGES = '/assets/categoriesoverview/';

/**
 * Subcategories with a fixed picture on the website, public/assets/Sub-Category Images/<slug>.jpg.
 * Keep in step with SUBCATEGORY_IMAGE_SLUGS in the website's lib/subCategoryImage.js.
 */
const SITE_PICTURE_SLUGS = new Set([
  '8', 'bakery-and-baked-goods', 'body-scrubs', 'bracelets-and-bangles', 'brooches-and-pins', 'brow-services',
  'charms', 'digital-art', 'earrings', 'food-and-related', 'for-kids', 'for-men', 'for-unisex', 'for-women',
  'games-and-puzzles', 'greeting-cards', 'hair-services', 'handbags-and-purses', 'handcrafted-decor',
  'handmade-soap', 'hats-and-headpieces', 'home-decor', 'keychains', 'lotions-and-body-butters', "men's-clothing",
  'nail-services', 'necklaces-and-pendants', 'notebooks-and-journals', 'oils', 'paintings', 'paper-art-and-prints',
  'rings', 'skincare-and-facial-services', 'snacks-and-confectionery', 'stickers-and-labels',
  'textile-and-fiber-art', 'toys', 'traditional-and-local-foods', "women's-clothing",
]);

/** Subcategory id → photo of one of its live products (GET /products/home-categories). */
export type ProductPhotos = ReadonlyMap<string, string>;

const adminPicture = (category: Category) => category.image?.trim();

function sitePicture({ slug }: Category): string | undefined {
  const name = slug?.trim();
  return name && SITE_PICTURE_SLUGS.has(name)
    ? `/assets/Sub-Category%20Images/${encodeURIComponent(name)}.jpg`
    : undefined;
}

const productPhoto = (category: Category, photos: ProductPhotos) => photos.get(String(category._id));

const present = (pictures: Array<string | undefined>): string[] => [
  ...new Set(pictures.filter((picture): picture is string => Boolean(picture))),
];

/** Pictures for a subcategory, best first; the next one is used when one is missing or won't load. */
export function subCategoryPictures(sub: Category, photos: ProductPhotos): string[] {
  return present([adminPicture(sub), sitePicture(sub), productPhoto(sub, photos)]);
}

/**
 * Pictures for a category, in the website's order (lib/categoryDirectory.js): its own admin image, a
 * subcategory's admin image, the website's subcategory picture, a product photo, then an old small picture.
 */
export function categoryPictures(category: Category, subs: Category[], photos: ProductPhotos): string[] {
  const own = adminPicture(category);
  const isOld = (picture?: string) => Boolean(picture?.startsWith(OLD_COLLAGES));
  const first = (pick: (sub: Category) => string | undefined) => subs.map(pick).find(Boolean);
  return present([
    isOld(own) ? undefined : own,
    first((sub) => (isOld(adminPicture(sub)) ? undefined : adminPicture(sub))),
    first(sitePicture),
    first((sub) => productPhoto(sub, photos)),
    isOld(own) ? own : undefined,
    first((sub) => (isOld(adminPicture(sub)) ? adminPicture(sub) : undefined)),
  ]);
}
