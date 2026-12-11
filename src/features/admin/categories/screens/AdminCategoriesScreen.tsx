import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { AppButton } from '../../../../components/ui/AppButton';
import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import { BottomSheet } from '../../../../components/ui/BottomSheet';
import { colors, radius, spacing } from '../../../../design-system';
import { ApiError, getErrorMessage } from '../../../../services/api/errors';
import { ScrollableOrderStatusTabs } from '../../../orders/components/ScrollableOrderStatusTabs';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import {
  deleteAdminCategory,
  getAdminCategoryLists,
  getAdminCategoryUsage,
  moveAdminChildCategory,
  moveAdminSubCategory,
  type AdminCategoryLists,
} from '../api/adminCategoriesApi';
import { AdminCategoryOptionList } from '../components/AdminCategoryOptionList';
import { AdminCategoryReassignSheet } from '../components/AdminCategoryReassignSheet';
import type {
  AdminCategoryLevel,
  AdminCategoryOption,
  AdminCategoryReassignTarget,
  AdminCategoryRecord,
  AdminCategoryVertical,
} from '../types/adminCategories';
import {
  buildCategoryTree,
  filterCategoryTree,
  isReassignConflict,
  LEVEL_LABEL,
  parentOptions,
  subOptions,
} from '../utils/adminCategoryContent';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminCategories'>;

const RETURN_TO = authReturnTo.adminCategories();

const VERTICAL_TABS: Array<{
  value: AdminCategoryVertical;
  label: string;
  description: string;
  addLabel: string;
  empty: string;
}> = [
  {
    value: 'product',
    label: 'Product categories',
    description: 'Where shop products are listed.',
    addLabel: '+ Add product category',
    empty: 'No product categories yet. Add one to get started.',
  },
  {
    value: 'service',
    label: 'Service categories',
    description: 'Where bookable services are listed.',
    addLabel: '+ Add service category',
    empty: 'No service categories yet. Add one to get started.',
  },
];

const EMPTY_LISTS: AdminCategoryLists = { parents: [], subs: [], children: [] };

interface DeleteFlow {
  level: AdminCategoryLevel;
  id: string;
  name: string;
  productCount: number;
}

interface MoveFlow {
  level: 'sub' | 'child';
  id: string;
  name: string;
  currentContainerId: string;
}

function ActionLink({
  label,
  onPress,
  destructive,
  disabled,
}: {
  label: string;
  onPress: () => void;
  destructive?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => [styles.actionLink, (pressed || disabled) && styles.pressed]}
    >
      <AppText
        variant="bodySmall"
        color={destructive ? 'error' : 'primary'}
        style={styles.actionLinkText}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

function ExpandButton({
  expanded,
  onPress,
  hasChildren,
}: {
  expanded: boolean;
  onPress: () => void;
  hasChildren: boolean;
}) {
  if (!hasChildren) {
    return <View style={styles.expandSpacer} />;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={expanded ? 'Collapse' : 'Expand'}
      onPress={onPress}
      hitSlop={8}
      style={styles.expandButton}
    >
      <Ionicons
        name={expanded ? 'chevron-down' : 'chevron-forward'}
        size={18}
        color={colors.textSecondary}
      />
    </Pressable>
  );
}

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function AdminCategoriesScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAdmin(RETURN_TO);

  const [vertical, setVertical] = useState<AdminCategoryVertical>(
    route.params?.vertical ?? 'product',
  );
  const [lists, setLists] = useState<AdminCategoryLists>(EMPTY_LISTS);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [expandedParents, setExpandedParents] = useState<Set<string>>(new Set());
  const [expandedSubs, setExpandedSubs] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteFlow, setDeleteFlow] = useState<DeleteFlow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [moveFlow, setMoveFlow] = useState<MoveFlow | null>(null);

  const load = useCallback(async (asRefresh = false) => {
    if (asRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      setLists(await getAdminCategoryLists());
      setLoaded(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load categories'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (isAuthorized) {
        void load();
      }
    }, [isAuthorized, load]),
  );

  // Coming back from the form: show its message and its tab.
  useEffect(() => {
    if (route.params?.notice) {
      setNotice(route.params.notice);
      navigation.setParams({ notice: undefined });
    }
    if (route.params?.vertical) {
      setVertical(route.params.vertical);
    }
  }, [navigation, route.params?.notice, route.params?.vertical]);

  const tab = VERTICAL_TABS.find((t) => t.value === vertical) ?? VERTICAL_TABS[0];
  const tree = useMemo(() => buildCategoryTree(lists, vertical), [lists, vertical]);
  const visibleTree = useMemo(() => filterCategoryTree(tree, search), [tree, search]);
  const searching = search.trim().length > 0;

  const switchVertical = (next: AdminCategoryVertical) => {
    if (next === vertical) {
      return;
    }
    setVertical(next);
    setSearch('');
    setExpandedParents(new Set());
    setExpandedSubs(new Set());
    navigation.setParams({ vertical: next });
  };

  const toggle = (setter: typeof setExpandedParents, id: string) =>
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });

  const openForm = (
    params: Omit<AdminStackParamList['AdminCategoryForm'], 'vertical'>,
  ) => {
    setNotice(null);
    navigation.navigate('AdminCategoryForm', { ...params, vertical });
  };

  const runDelete = async (flow: DeleteFlow, target?: AdminCategoryReassignTarget) => {
    setDeleteBusy(true);
    setBusyId(flow.id);
    try {
      await deleteAdminCategory(flow.level, flow.id, target);
      setDeleteFlow(null);
      setNotice('Deleted');
      await load(true);
    } catch (err) {
      if (isReassignConflict(err)) {
        // Products were added since the usage check: ask where they go.
        const usage = (err as ApiError).data?.usage as { productCount?: number } | undefined;
        setDeleteFlow({ ...flow, productCount: usage?.productCount ?? flow.productCount });
        return;
      }
      Alert.alert('Delete failed', getErrorMessage(err, 'Delete failed'));
    } finally {
      setDeleteBusy(false);
      setBusyId(null);
    }
  };

  const requestDelete = async (level: AdminCategoryLevel, record: AdminCategoryRecord) => {
    setNotice(null);
    setBusyId(record._id);
    try {
      const usage = await getAdminCategoryUsage(level, record._id);
      if (level === 'parent' && (usage.subCategoryCount ?? 0) > 0) {
        Alert.alert(
          'Category not empty',
          'This category still has subcategories. Delete or move them first.',
        );
        return;
      }
      if (level === 'sub' && (usage.childCategoryCount ?? 0) > 0) {
        Alert.alert(
          'Subcategory not empty',
          'This subcategory still has child categories. Delete or move them first.',
        );
        return;
      }
      const flow: DeleteFlow = {
        level,
        id: record._id,
        name: record.name ?? 'Unnamed',
        productCount: usage.productCount ?? 0,
      };
      if (flow.productCount > 0) {
        setDeleteFlow(flow);
        return;
      }
      Alert.alert(
        `Delete ${LEVEL_LABEL[level]}`,
        `Delete "${flow.name}"? This cannot be undone. The ${LEVEL_LABEL[level]} will be removed from the catalog.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => void runDelete(flow) },
        ],
      );
    } catch (err) {
      Alert.alert('Could not delete', getErrorMessage(err, 'Could not check the category'));
    } finally {
      setBusyId(null);
    }
  };

  const moveOptions: AdminCategoryOption[] = useMemo(() => {
    if (!moveFlow) {
      return [];
    }
    return moveFlow.level === 'sub'
      ? parentOptions(tree, moveFlow.currentContainerId)
      : subOptions(tree, moveFlow.currentContainerId);
  }, [moveFlow, tree]);

  const confirmMove = (flow: MoveFlow, option: AdminCategoryOption) => {
    Alert.alert(
      `Move ${LEVEL_LABEL[flow.level]}`,
      `Move "${flow.name}" to "${option.label}"? Its products move with it.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Move',
          onPress: () => {
            void (async () => {
              setMoveFlow(null);
              setBusyId(flow.id);
              try {
                if (flow.level === 'sub') {
                  await moveAdminSubCategory(flow.id, option.value);
                } else {
                  await moveAdminChildCategory(flow.id, option.value);
                }
                setNotice('Moved');
                await load(true);
              } catch (err) {
                Alert.alert('Move failed', getErrorMessage(err, 'Move failed'));
              } finally {
                setBusyId(null);
              }
            })();
          },
        },
      ],
    );
  };

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  if (!loaded && loading) {
    return (
      <View style={styles.centered}>
        <AppText variant="bodySmall" color="textSecondary">
          Loading categories…
        </AppText>
      </View>
    );
  }

  if (!loaded && error) {
    return (
      <View style={styles.centered}>
        <ErrorState message={error} onAction={() => void load()} />
      </View>
    );
  }

  const anyBusy = busyId !== null || deleteBusy;

  return (
    <>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load(true)}
            tintColor={colors.primary}
          />
        }
      >
        <ScrollableOrderStatusTabs
          tabs={VERTICAL_TABS.map(({ value, label }) => ({ value, label }))}
          activeValue={vertical}
          onChange={switchVertical}
        />

        <AppText variant="bodyMedium" color="textSecondary">
          {tab.description}
        </AppText>

        {notice ? (
          <View style={styles.notice}>
            <AppText variant="bodySmall" color="success" style={styles.noticeText}>
              {notice}
            </AppText>
            <Pressable accessibilityRole="button" onPress={() => setNotice(null)} hitSlop={8}>
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>
        ) : null}

        {error ? <ErrorState message={error} onAction={() => void load()} /> : null}

        <AppButton
          label={tab.addLabel}
          onPress={() => openForm({ mode: 'add', level: 'parent' })}
          disabled={anyBusy}
          fullWidth
        />

        <AppInput
          value={search}
          tone="surface"
          onChangeText={setSearch}
          placeholder="Search by name or slug"
          autoCorrect={false}
          autoCapitalize="none"
        />

        {visibleTree.length === 0 ? (
          <EmptyState
            title={searching ? 'No match' : 'No categories'}
            message={searching ? 'No category matches your search.' : tab.empty}
          />
        ) : (
          visibleTree.map((parent) => {
            const p = parent.record;
            const parentOpen = searching || expandedParents.has(p._id);
            return (
              <View key={p._id} style={styles.card}>
                <View style={styles.row}>
                  <ExpandButton
                    expanded={parentOpen}
                    hasChildren={parent.subs.length > 0}
                    onPress={() => toggle(setExpandedParents, p._id)}
                  />
                  <View style={styles.rowText}>
                    <AppText variant="bodyMedium" style={styles.parentName}>
                      {p.name || 'Unnamed'}
                    </AppText>
                    <AppText variant="bodySmall" color="textMuted" numberOfLines={1}>
                      {`/${p.slug ?? ''} · ${countLabel(parent.subs.length, 'subcategory', 'subcategories')}`}
                    </AppText>
                  </View>
                </View>
                <View style={styles.actions}>
                  <ActionLink
                    label="Add sub"
                    disabled={anyBusy}
                    onPress={() => {
                      setExpandedParents((s) => new Set(s).add(p._id));
                      openForm({ mode: 'add', level: 'sub', parentId: p._id });
                    }}
                  />
                  <ActionLink
                    label="Edit"
                    disabled={anyBusy}
                    onPress={() => openForm({ mode: 'edit', level: 'parent', record: p })}
                  />
                  <ActionLink
                    label={busyId === p._id ? 'Checking…' : 'Delete'}
                    destructive
                    disabled={anyBusy}
                    onPress={() => void requestDelete('parent', p)}
                  />
                </View>

                {parentOpen
                  ? parent.subs.map((sub) => {
                      const s = sub.record;
                      const subOpen = searching || expandedSubs.has(s._id);
                      return (
                        <View key={s._id} style={styles.subBlock}>
                          <View style={styles.row}>
                            <ExpandButton
                              expanded={subOpen}
                              hasChildren={sub.children.length > 0}
                              onPress={() => toggle(setExpandedSubs, s._id)}
                            />
                            <View style={styles.rowText}>
                              <AppText variant="bodyMedium">{s.name || 'Unnamed'}</AppText>
                              <AppText variant="bodySmall" color="textMuted" numberOfLines={1}>
                                {`/${s.slug ?? ''} · ${countLabel(sub.children.length, 'child', 'children')}`}
                              </AppText>
                            </View>
                          </View>
                          <View style={styles.actions}>
                            <ActionLink
                              label="Add child"
                              disabled={anyBusy}
                              onPress={() => {
                                setExpandedSubs((x) => new Set(x).add(s._id));
                                openForm({ mode: 'add', level: 'child', subCategoryId: s._id });
                              }}
                            />
                            <ActionLink
                              label="Move"
                              disabled={anyBusy}
                              onPress={() =>
                                setMoveFlow({
                                  level: 'sub',
                                  id: s._id,
                                  name: s.name ?? 'Unnamed',
                                  currentContainerId: p._id,
                                })
                              }
                            />
                            <ActionLink
                              label="Edit"
                              disabled={anyBusy}
                              onPress={() => openForm({ mode: 'edit', level: 'sub', record: s })}
                            />
                            <ActionLink
                              label={busyId === s._id ? 'Checking…' : 'Delete'}
                              destructive
                              disabled={anyBusy}
                              onPress={() => void requestDelete('sub', s)}
                            />
                          </View>

                          {subOpen
                            ? sub.children.map((c) => (
                                <View key={c._id} style={styles.childBlock}>
                                  <View style={styles.rowText}>
                                    <AppText variant="bodyMedium">{c.name || 'Unnamed'}</AppText>
                                    <AppText
                                      variant="bodySmall"
                                      color="textMuted"
                                      numberOfLines={1}
                                    >
                                      {`/${c.slug ?? ''}`}
                                    </AppText>
                                  </View>
                                  <View style={[styles.actions, styles.childActions]}>
                                    <ActionLink
                                      label="Move"
                                      disabled={anyBusy}
                                      onPress={() =>
                                        setMoveFlow({
                                          level: 'child',
                                          id: c._id,
                                          name: c.name ?? 'Unnamed',
                                          currentContainerId: s._id,
                                        })
                                      }
                                    />
                                    <ActionLink
                                      label="Edit"
                                      disabled={anyBusy}
                                      onPress={() =>
                                        openForm({ mode: 'edit', level: 'child', record: c })
                                      }
                                    />
                                    <ActionLink
                                      label={busyId === c._id ? 'Checking…' : 'Delete'}
                                      destructive
                                      disabled={anyBusy}
                                      onPress={() => void requestDelete('child', c)}
                                    />
                                  </View>
                                </View>
                              ))
                            : null}
                        </View>
                      );
                    })
                  : null}
              </View>
            );
          })
        )}
      </ScrollView>

      <AdminCategoryReassignSheet
        visible={deleteFlow !== null}
        level={deleteFlow?.level ?? 'parent'}
        categoryId={deleteFlow?.id ?? ''}
        categoryName={deleteFlow?.name ?? ''}
        productCount={deleteFlow?.productCount ?? 0}
        tree={tree}
        busy={deleteBusy}
        onClose={() => setDeleteFlow(null)}
        onConfirm={(target) => {
          if (deleteFlow) {
            void runDelete(deleteFlow, target);
          }
        }}
      />

      <BottomSheet
        visible={moveFlow !== null}
        onClose={() => setMoveFlow(null)}
        title={moveFlow ? `Move "${moveFlow.name}"` : ''}
      >
        <View style={styles.sheetBody}>
          <AppText variant="bodySmall" color="textSecondary">
            {moveFlow?.level === 'sub'
              ? 'Choose the new category. The subcategory keeps its child categories, and its products move with it.'
              : 'Choose the new subcategory. Products in this child category move with it.'}
          </AppText>
          <AdminCategoryOptionList
            options={moveOptions}
            emptyMessage={`There is no other ${moveFlow?.level === 'sub' ? 'category' : 'subcategory'} to move to.`}
            onSelect={(option) => {
              if (moveFlow) {
                confirmMove(moveFlow, option);
              }
            }}
          />
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.medium,
    backgroundColor: colors.successBg,
  },
  noticeText: {
    flex: 1,
    fontWeight: '600',
  },
  card: {
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceWhite,
    padding: spacing.md,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  parentName: {
    fontWeight: '700',
  },
  expandButton: {
    width: 24,
    alignItems: 'center',
  },
  expandSpacer: {
    width: 24,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    paddingLeft: 32,
  },
  childActions: {
    paddingLeft: 0,
  },
  actionLink: {
    paddingVertical: spacing.xs,
  },
  actionLinkText: {
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.5,
  },
  subBlock: {
    marginLeft: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
    gap: spacing.sm,
  },
  childBlock: {
    marginLeft: 32 + spacing.md,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: colors.borderStrong,
    gap: spacing.xs,
  },
  sheetBody: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
});
