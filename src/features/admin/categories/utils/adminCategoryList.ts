import type { AdminProductCardAction } from '../../product-management/components/AdminProductCardActionsMenu';
import type { AdminCategoryLists } from '../api/adminCategoriesApi';
import type { AdminCategoryLevel, AdminCategoryRecord, AdminCategoryVertical } from '../types/adminCategories';
import { buildCategoryTree } from './adminCategoryContent';

/**
 * The admin's category list: one level at a time (categories, their subcategories, their child categories),
 * and a search through all of them. Same rows and words as the website (lib/adminCategories.js).
 */
export const LEVELS: Record<
  AdminCategoryLevel,
  { one: string; many: string; title: string; inside: AdminCategoryLevel | '' }
> = {
  parent: { one: 'category', many: 'categories', title: 'Category', inside: 'sub' },
  sub: { one: 'subcategory', many: 'subcategories', title: 'Subcategory', inside: 'child' },
  child: { one: 'child category', many: 'child categories', title: 'Child Category', inside: '' },
};

export interface AdminCategoryRow {
  _id: string;
  record: AdminCategoryRecord;
  level: AdminCategoryLevel;
  name: string;
  slug: string;
  image: string | null;
  /** The categories it is in, the top one first. */
  path: Array<{ _id: string; name: string }>;
  /** How many are inside it. */
  count: number;
}

/** Every category of one type, in menu order. */
export function categoryRows(lists: AdminCategoryLists, vertical: AdminCategoryVertical): AdminCategoryRow[] {
  const row = (
    record: AdminCategoryRecord,
    level: AdminCategoryLevel,
    path: AdminCategoryRow[],
    count: number,
  ): AdminCategoryRow => ({
    _id: record._id,
    record,
    level,
    name: record.name || 'Unnamed',
    slug: record.slug ?? '',
    image: record.image || null,
    path: path.map(({ _id, name }) => ({ _id, name })),
    count,
  });
  return buildCategoryTree(lists, vertical).flatMap((parent) => {
    const top = row(parent.record, 'parent', [], parent.subs.length);
    return [
      top,
      ...parent.subs.flatMap((s) => {
        const sub = row(s.record, 'sub', [top], s.children.length);
        return [sub, ...s.children.map((child) => row(child, 'child', [top, sub], 0))];
      }),
    ];
  });
}

/** What the list shows: the rows inside `openId` ('' = the top), or every row with all of these words. */
export function visibleCategories(rows: AdminCategoryRow[], openId: string, search: string): AdminCategoryRow[] {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return rows.filter((row) => (row.path[row.path.length - 1]?._id ?? '') === openId);
  return rows.filter((row) => words.every((word) => `${row.name} ${row.slug}`.toLowerCase().includes(word)));
}

export const countText = (count: number, level: AdminCategoryLevel): string =>
  `${count} ${count === 1 ? LEVELS[level].one : LEVELS[level].many}`;

/** "4 subcategories", "No subcategories yet"; '' for a child category, which has nothing inside. */
export function insideText({ level, count }: AdminCategoryRow): string {
  const { inside } = LEVELS[level];
  if (!inside) return '';
  return count ? countText(count, inside) : `No ${LEVELS[inside].many} yet`;
}

/** "in Fashion › Dresses"; '' at the top. */
export const pathText = ({ path }: AdminCategoryRow): string =>
  path.length ? `in ${path.map((p) => p.name).join(' › ')}` : '';

export const ADD_LABEL = { sub: 'Add Subcategory', child: 'Add Child Category' } as const;

/** "duplicate" adds inside it and "editVariations" moves it: the shared menu has no ids of their own for these. */
export function categoryActions({ level }: AdminCategoryRow): AdminProductCardAction[] {
  const { title, inside } = LEVELS[level];
  return [
    ...(inside
      ? [
          { id: 'view' as const, label: inside === 'sub' ? 'View Subcategories' : 'View Child Categories' },
          { id: 'duplicate' as const, label: ADD_LABEL[inside as 'sub' | 'child'] },
        ]
      : []),
    { id: 'edit', label: `Edit ${title}` },
    ...(level === 'parent' ? [] : [{ id: 'editVariations' as const, label: `Move ${title}` }]),
    { id: 'delete', label: `Delete ${title}`, destructive: true },
  ];
}
