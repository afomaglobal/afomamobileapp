import { spacing } from '../../../design-system';

export const CATEGORY_GRID_HORIZONTAL_PADDING = spacing.lg;

export const CATEGORY_GRID_COLUMN_GAP = spacing.md;

/** Between one row's names and the next row's photos. */
export const CATEGORY_GRID_ROW_GAP = spacing.xl;

export const CATEGORY_GRID_COLUMNS = 2;

export function getCategoryCompactTileWidth(screenWidth: number): number {
  const gap = CATEGORY_GRID_COLUMN_GAP;
  return (
    (screenWidth -
      CATEGORY_GRID_HORIZONTAL_PADDING * 2 -
      gap * (CATEGORY_GRID_COLUMNS - 1)) /
    CATEGORY_GRID_COLUMNS
  );
}
