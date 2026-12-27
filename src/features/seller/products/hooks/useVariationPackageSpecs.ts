import { useCallback, useState } from 'react';

import type { Product, ProductVariation } from '../../../../services/types/product';
import type { VariationRow } from '../types/customizableProductForm';
import {
  emptyPackageSpec,
  formatPackageSpec,
  isPackageSpecComplete,
  isPackageSpecSameForAll,
  packageSpecErrors,
  packageSpecValues,
  savedPackageSpecFor,
  switchPackageSpecs,
  variationsPackageSpecBody,
  type PackageSpecField,
  type PackageSpecValues,
} from '../../../products/utils/variationPackageSpecs';
import type { VariationsPackageSpecBody } from '../api/sellerProductsApi';

function rowAttributes(row: VariationRow, attributeNames: string[]): Record<string, string> {
  return Object.fromEntries(attributeNames.map((attribute) => [attribute, row[attribute] ?? '']));
}

/**
 * Package specifications in the variations step: one set for every variation (`sharedSpec`, saved
 * as the product's) or one per variation row, kept by row id because rows hold only text fields.
 */
export function useVariationPackageSpecs() {
  const [sameForAll, setSameForAllState] = useState(true);
  const [sharedSpec, setSharedSpec] = useState<PackageSpecValues>(emptyPackageSpec());
  const [sharedErrors, setSharedErrors] = useState<Partial<Record<PackageSpecField, string>>>({});
  const [dispatchDays, setDispatchDays] = useState('');
  const [specsByRow, setSpecsByRow] = useState<Record<string, PackageSpecValues>>({});
  /** What variations added later start with: the shared one, typed before switching to one each. */
  const [startSpec, setStartSpec] = useState<PackageSpecValues>(emptyPackageSpec());

  const loadFromProduct = useCallback(
    (product: Product, rows: VariationRow[], attributeNames: string[]) => {
      setSameForAllState(isPackageSpecSameForAll(product));
      setSharedSpec(packageSpecValues(product));
      setSharedErrors({});
      setStartSpec(emptyPackageSpec());
      setDispatchDays(product.dispatchDays != null ? String(product.dispatchDays) : '');
      setSpecsByRow(
        Object.fromEntries(
          rows.map((row) => [
            row.id,
            savedPackageSpecFor(product, rowAttributes(row, attributeNames)) ?? emptyPackageSpec(),
          ]),
        ),
      );
    },
    [],
  );

  const specFor = useCallback(
    (rowId: string): PackageSpecValues => specsByRow[rowId] ?? startSpec,
    [specsByRow, startSpec],
  );

  const setSharedField = useCallback((field: PackageSpecField, value: string) => {
    setSharedSpec((current) => ({ ...current, [field]: value }));
    setSharedErrors((current) => ({ ...current, [field]: undefined }));
  }, []);

  /** Switching copies what is already filled in, so nothing is typed twice. */
  const setSameForAll = useCallback(
    (value: boolean, rows: VariationRow[]) => {
      const next = switchPackageSpecs({
        sameForAll: value,
        sharedSpec,
        rowSpecs: specsByRow,
        rowIds: rows.map((row) => row.id),
      });
      setSameForAllState(value);
      setStartSpec(!value && isPackageSpecComplete(sharedSpec) ? { ...sharedSpec } : emptyPackageSpec());
      setSharedSpec(next.sharedSpec);
      setSpecsByRow(next.rowSpecs as Record<string, PackageSpecValues>);
    },
    [sharedSpec, specsByRow],
  );

  /** Checks the shared fields when they apply; returns whether they are fine. */
  const validateShared = useCallback((): boolean => {
    const errors = sameForAll ? packageSpecErrors(sharedSpec) : {};
    setSharedErrors(errors);
    return Object.keys(errors).length === 0;
  }, [sameForAll, sharedSpec]);

  /** The choice, and the shared specification when it applies, sent with the variations. */
  const saveFields = useCallback(
    (): VariationsPackageSpecBody => variationsPackageSpecBody(sameForAll, sharedSpec),
    [sameForAll, sharedSpec],
  );

  /** Saves one row's specification. */
  const setRowSpec = useCallback((rowId: string, spec: PackageSpecValues) => {
    setSpecsByRow((current) => ({ ...current, [rowId]: { ...spec } }));
  }, []);

  /** Row errors for variations missing their own specification, by row index. */
  const rowErrors = useCallback(
    (rows: VariationRow[]): Record<number, Record<string, string>> => {
      if (sameForAll) {
        return {};
      }
      const errors: Record<number, Record<string, string>> = {};
      rows.forEach((row, index) => {
        if (!isPackageSpecComplete(specFor(row.id))) {
          errors[index] = { packageSpec: 'Add the package specifications' };
        }
      });
      return errors;
    },
    [sameForAll, specFor],
  );

  /** Variations as sent: each carries its specification when it has its own. */
  const withSpecs = useCallback(
    (variations: ProductVariation[], rows: VariationRow[]): ProductVariation[] =>
      sameForAll
        ? variations
        : variations.map((variation, index) => ({
            ...variation,
            packageSpec: specFor(rows[index]?.id),
          })),
    [sameForAll, specFor],
  );

  return {
    sameForAll,
    setSameForAll,
    sharedSpec,
    sharedErrors,
    sharedSummary: formatPackageSpec(sharedSpec),
    dispatchDays,
    setSharedField,
    validateShared,
    saveFields,
    specFor,
    loadFromProduct,
    setRowSpec,
    rowErrors,
    withSpecs,
  };
}

/** "Size: M · Colour: Red" for a row. */
export function variationRowLabel(row: VariationRow | undefined, attributeNames: string[]): string {
  if (!row) {
    return '';
  }
  return attributeNames.map((attribute) => `${attribute}: ${row[attribute]?.trim() || '–'}`).join(' · ');
}

/** Merges two sets of row errors by row index. */
export function mergeRowErrors(
  a: Record<number, Record<string, string>>,
  b: Record<number, Record<string, string>>,
): Record<number, Record<string, string>> {
  const out: Record<number, Record<string, string>> = { ...a };
  Object.entries(b).forEach(([index, errors]) => {
    out[Number(index)] = { ...(out[Number(index)] ?? {}), ...errors };
  });
  return out;
}
