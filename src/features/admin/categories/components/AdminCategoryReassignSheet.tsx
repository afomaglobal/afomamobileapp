import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { BottomSheet } from '../../../../components/ui/BottomSheet';
import { colors, radius, spacing } from '../../../../design-system';
import type {
  AdminCategoryLevel,
  AdminCategoryReassignTarget,
  AdminCategoryTreeParent,
} from '../types/adminCategories';
import {
  childOptionsForSub,
  isReassignTargetComplete,
  LEVEL_LABEL,
  parentOptions,
  subOptionsForParent,
} from '../utils/adminCategoryContent';
import { AdminCategoryOptionList } from './AdminCategoryOptionList';

export interface AdminCategoryReassignSheetProps {
  visible: boolean;
  level: AdminCategoryLevel;
  categoryId: string;
  categoryName: string;
  productCount: number;
  tree: AdminCategoryTreeParent[];
  busy: boolean;
  onClose: () => void;
  onConfirm: (target: AdminCategoryReassignTarget) => void;
}

function ChosenRow({ caption, label, onChange }: { caption: string; label: string; onChange: () => void }) {
  return (
    <View style={styles.chosen}>
      <View style={styles.chosenText}>
        <AppText variant="bodySmall" color="textSecondary">
          {caption}
        </AppText>
        <AppText variant="bodyMedium" numberOfLines={2}>
          {label}
        </AppText>
      </View>
      <Pressable accessibilityRole="button" onPress={onChange} hitSlop={8}>
        <AppText variant="bodySmall" color="primary" style={styles.change}>
          Change
        </AppText>
      </Pressable>
    </View>
  );
}

/**
 * Delete a category that still has products: pick where its products go, step by step
 * (category → subcategory → child category). The pick must reach the deleted level.
 */
export function AdminCategoryReassignSheet({
  visible,
  level,
  categoryId,
  categoryName,
  productCount,
  tree,
  busy,
  onClose,
  onConfirm,
}: AdminCategoryReassignSheetProps) {
  const [parentId, setParentId] = useState('');
  const [subId, setSubId] = useState('');
  const [childId, setChildId] = useState('');

  useEffect(() => {
    if (visible) {
      setParentId('');
      setSubId('');
      setChildId('');
    }
  }, [visible, categoryId]);

  const parents = useMemo(
    () => parentOptions(tree, level === 'parent' ? categoryId : undefined),
    [tree, level, categoryId],
  );
  const subs = useMemo(
    () => (parentId ? subOptionsForParent(tree, parentId, level === 'sub' ? categoryId : undefined) : []),
    [tree, parentId, level, categoryId],
  );
  const children = useMemo(
    () => (subId ? childOptionsForSub(tree, subId, level === 'child' ? categoryId : undefined) : []),
    [tree, subId, level, categoryId],
  );

  const target: AdminCategoryReassignTarget = {
    categoryId: parentId || undefined,
    subCategoryId: subId || undefined,
    childCategoryId: childId || undefined,
  };
  const complete = isReassignTargetComplete(level, target);
  const labelOf = (list: { value: string; label: string }[], id: string) =>
    list.find((o) => o.value === id)?.label ?? '';

  const needs =
    level === 'child'
      ? 'a child category'
      : level === 'sub'
        ? 'a subcategory'
        : 'a category (subcategory and child category are optional)';

  return (
    <BottomSheet
      visible={visible}
      onClose={busy ? () => undefined : onClose}
      title={`Delete ${LEVEL_LABEL[level]}`}
      maxHeightRatio={0.9}
      footer={
        <View style={styles.footer}>
          <AppButton label="Cancel" variant="ghost" onPress={onClose} disabled={busy} />
          <AppButton
            label={busy ? 'Deleting…' : 'Move products and delete'}
            onPress={() => onConfirm(target)}
            loading={busy}
            disabled={busy || !complete}
          />
        </View>
      }
    >
      <View style={styles.body}>
        <AppText variant="bodySmall" color="textSecondary">
          {`"${categoryName}" has ${productCount} product${productCount === 1 ? '' : 's'}. Choose where they move before it is deleted: ${needs}. This cannot be undone.`}
        </AppText>

        {parentId ? (
          <ChosenRow
            caption="Category"
            label={labelOf(parents, parentId)}
            onChange={() => {
              setParentId('');
              setSubId('');
              setChildId('');
            }}
          />
        ) : (
          <AdminCategoryOptionList
            options={parents}
            emptyMessage="No other category to move products to. Add one first."
            onSelect={(o) => setParentId(o.value)}
          />
        )}

        {parentId && subId ? (
          <ChosenRow
            caption="Subcategory"
            label={labelOf(subs, subId)}
            onChange={() => {
              setSubId('');
              setChildId('');
            }}
          />
        ) : null}
        {parentId && !subId ? (
          <>
            <AppText variant="bodyMedium" style={styles.stepTitle}>
              {level === 'parent' ? 'Subcategory (optional)' : 'Subcategory'}
            </AppText>
            <AdminCategoryOptionList
              options={subs}
              emptyMessage="This category has no other subcategories."
              onSelect={(o) => setSubId(o.value)}
            />
          </>
        ) : null}

        {subId && childId ? (
          <ChosenRow
            caption="Child category"
            label={labelOf(children, childId)}
            onChange={() => setChildId('')}
          />
        ) : null}
        {subId && !childId ? (
          <>
            <AppText variant="bodyMedium" style={styles.stepTitle}>
              {level === 'child' ? 'Child category' : 'Child category (optional)'}
            </AppText>
            <AdminCategoryOptionList
              options={children}
              emptyMessage="This subcategory has no other child categories."
              onSelect={(o) => setChildId(o.value)}
            />
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  stepTitle: {
    fontWeight: '700',
  },
  chosen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.medium,
    backgroundColor: colors.primarySoft,
  },
  chosenText: {
    flex: 1,
    gap: 2,
  },
  change: {
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
});
