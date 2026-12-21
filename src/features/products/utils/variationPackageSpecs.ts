/**
 * Package specifications (weight, height, length, width) of a customizable product's variations.
 *
 * The API keeps them apart from the variation rows, in `product.variationPackageSpecs`, each naming
 * the options of its row, and `product.packageSpecSameForAll` (default true) says whether the
 * product's own four fields apply to every variation. When each variation has its own, the app sends
 * it on the row as `packageSpec`; the API removes it from the saved row.
 */

export type PackageSpecField = 'weight' | 'height' | 'length' | 'width';

export type PackageSpecValues = Record<PackageSpecField, string>;

export interface VariationPackageSpec {
  attributes?: Record<string, string>;
  weight?: number | null;
  height?: number | null;
  length?: number | null;
  width?: number | null;
}

interface ProductWithPackageSpecs {
  packageSpecSameForAll?: boolean;
  variationPackageSpecs?: VariationPackageSpec[];
  weight?: number | string | null;
  height?: number | string | null;
  length?: number | string | null;
  width?: number | string | null;
}

export const PACKAGE_SPEC_FIELDS: Array<{ key: PackageSpecField; label: string; short: string }> = [
  { key: 'weight', label: 'Weight (kg)', short: 'Weight' },
  { key: 'length', label: 'Length (cm)', short: 'Length' },
  { key: 'width', label: 'Width (cm)', short: 'Width' },
  { key: 'height', label: 'Height (cm)', short: 'Height' },
];

const NUMERIC_PATTERN = /^[0-9]+(\.[0-9]+)?$/;

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value).trim());

/** One specification for every variation unless the product says otherwise. */
export function isPackageSpecSameForAll(product?: ProductWithPackageSpecs | null): boolean {
  return product?.packageSpecSameForAll !== false;
}

export function emptyPackageSpec(): PackageSpecValues {
  return { weight: '', height: '', length: '', width: '' };
}

export function packageSpecValues(source?: Partial<Record<PackageSpecField, unknown>> | null): PackageSpecValues {
  return {
    weight: text(source?.weight),
    height: text(source?.height),
    length: text(source?.length),
    width: text(source?.width),
  };
}

function sameAttributes(a: Record<string, unknown> = {}, b: Record<string, unknown> = {}): boolean {
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) {
    return false;
  }
  return keys.every((key) => text(a[key]).toLowerCase() === text(b[key]).toLowerCase());
}

/** The saved specification of the variation with these options, or null. */
export function savedPackageSpecFor(
  product: ProductWithPackageSpecs | null | undefined,
  attributes: Record<string, unknown>,
): PackageSpecValues | null {
  const entry = product?.variationPackageSpecs?.find((spec) => sameAttributes(spec?.attributes, attributes));
  return entry ? packageSpecValues(entry) : null;
}

/** Errors by field; empty when the specification is complete. */
export function packageSpecErrors(spec?: Partial<PackageSpecValues> | null): Partial<Record<PackageSpecField, string>> {
  const errors: Partial<Record<PackageSpecField, string>> = {};
  PACKAGE_SPEC_FIELDS.forEach(({ key, short }) => {
    const value = text(spec?.[key]);
    if (!value) {
      errors[key] = 'Required';
    } else if (!NUMERIC_PATTERN.test(value)) {
      errors[key] = 'Please enter numbers only';
    } else if (!(parseFloat(value) > 0)) {
      errors[key] = `${short} must be greater than 0`;
    }
  });
  return errors;
}

export function isPackageSpecComplete(spec?: Partial<PackageSpecValues> | null): boolean {
  return Object.keys(packageSpecErrors(spec)).length === 0;
}

/** "1.5 kg · 20 × 10 × 5 cm" (length × width × height), or "" when nothing is set. */
export function formatPackageSpec(spec?: Partial<Record<PackageSpecField, unknown>> | null): string {
  const v = packageSpecValues(spec);
  if (!v.weight && !v.length && !v.width && !v.height) {
    return '';
  }
  const dash = (value: string) => value || '–';
  return `${dash(v.weight)} kg · ${dash(v.length)} × ${dash(v.width)} × ${dash(v.height)} cm`;
}

/** What a listing's view shows for one variation's package. */
export function packageSummaryForVariation(
  product: ProductWithPackageSpecs | null | undefined,
  attributes: Record<string, unknown>,
): string {
  const saved = savedPackageSpecFor(product, attributes);
  return formatPackageSpec(saved ?? (isPackageSpecSameForAll(product) ? product : null));
}

/**
 * Turning "Same package specifications for all variations" on or off: what is already filled in is
 * copied over (shared fields from a row, or empty rows from the shared fields), so nothing is typed twice.
 */
export function switchPackageSpecs(input: {
  sameForAll: boolean;
  sharedSpec: PackageSpecValues;
  rowSpecs: Record<string, PackageSpecValues | undefined>;
  rowIds: string[];
}): { sharedSpec: PackageSpecValues; rowSpecs: Record<string, PackageSpecValues | undefined> } {
  const { sameForAll, sharedSpec, rowSpecs, rowIds } = input;
  if (sameForAll) {
    if (isPackageSpecComplete(sharedSpec)) {
      return { sharedSpec, rowSpecs };
    }
    const filled = rowIds.map((id) => rowSpecs[id]).find((spec) => isPackageSpecComplete(spec));
    return { sharedSpec: filled ? { ...filled } : sharedSpec, rowSpecs };
  }
  if (!isPackageSpecComplete(sharedSpec)) {
    return { sharedSpec, rowSpecs };
  }
  const next = { ...rowSpecs };
  rowIds.forEach((id) => {
    if (!isPackageSpecComplete(next[id])) {
      next[id] = { ...sharedSpec };
    }
  });
  return { sharedSpec, rowSpecs: next };
}

/** What PUT /products/variations/:id gets besides the rows: the choice, and the shared specification when it applies. */
export function variationsPackageSpecBody(
  sameForAll: boolean,
  sharedSpec: PackageSpecValues,
): { packageSpecSameForAll: boolean } & Partial<PackageSpecValues> {
  return { packageSpecSameForAll: sameForAll, ...(sameForAll ? sharedSpec : {}) };
}
