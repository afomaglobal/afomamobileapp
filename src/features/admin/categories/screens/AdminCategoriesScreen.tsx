import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { ListCard, ListText } from '../../../../components/list/ListCard';
import { filterGroup, ListTop, useHeaderAdd } from '../../../../components/list/ListTop';
import { AppText } from '../../../../components/ui/AppText';
import { BottomSheet } from '../../../../components/ui/BottomSheet';
import { colors, layout, radius, spacing } from '../../../../design-system';
import { ApiError, getErrorMessage } from '../../../../services/api/errors';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { OrderListSearchBar } from '../../../orders/components/OrderListSearchBar';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { AdminCommissionCardSkeleton } from '../../commission/components/AdminCommissionCardSkeleton';
import {
  AdminProductCardActionsMenu,
  type AdminProductCardActionId,
} from '../../product-management/components/AdminProductCardActionsMenu';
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
  AdminCategoryVertical,
} from '../types/adminCategories';
import {
  buildCategoryTree,
  isReassignConflict,
  LEVEL_LABEL,
  parentOptions,
  subOptions,
} from '../utils/adminCategoryContent';
import {
  ADD_LABEL,
  categoryActions,
  categoryRows,
  countText,
  insideText,
  LEVELS,
  pathText,
  visibleCategories,
  type AdminCategoryRow,
} from '../utils/adminCategoryList';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminCategories'>;

const RETURN_TO = authReturnTo.adminCategories();

const VERTICALS: Array<{ value: AdminCategoryVertical; label: string; description: string; add: string; empty: string }> = [
  {
    value: 'product',
    label: 'Products',
    description: 'Where shop products are listed. Open one to see what is inside.',
    add: 'Add Product Category',
    empty: 'No product categories yet. Add one to get started.',
  },
  {
    value: 'service',
    label: 'Services',
    description: 'Where bookable services are listed. Open one to see what is inside.',
    add: 'Add Service Category',
    empty: 'No service categories yet. Add one to get started.',
  },
];
const SKELETON_ITEMS = ['c1', 'c2', 'c3'] as const;

const EMPTY_LISTS: AdminCategoryLists = { parents: [], subs: [], children: [] };
/** The last lists, so opening a category shows what is inside at once while it loads again. */
let lastLists: AdminCategoryLists | null = null;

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

/** Categories, one level at a time: opening one shows what is inside it on a screen of its own. */
export function AdminCategoriesScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAdmin(RETURN_TO);
  const openId = route.params?.openId ?? '';

  const [vertical, setVertical] = useState<AdminCategoryVertical>(
    route.params?.vertical ?? 'product',
  );
  const [lists, setLists] = useState<AdminCategoryLists>(lastLists ?? EMPTY_LISTS);
  const [loaded, setLoaded] = useState(lastLists !== null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [menuRow, setMenuRow] = useState<AdminCategoryRow | null>(null);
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
      lastLists = await getAdminCategoryLists();
      setLists(lastLists);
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

  const kind = VERTICALS.find((v) => v.value === vertical) ?? VERTICALS[0];
  const tree = useMemo(() => buildCategoryTree(lists, vertical), [lists, vertical]);
  const rows = useMemo(() => categoryRows(lists, vertical), [lists, vertical]);
  const opened = rows.find((row) => row._id === openId);
  /** What the open category holds, which is what "Add" adds; '' when it was deleted. */
  const level = openId ? (opened ? LEVELS[opened.level].inside : '') : 'parent';
  const searching = search.trim().length > 0;
  const shown = visibleCategories(rows, openId, search);

  const openForm = (params: Omit<AdminStackParamList['AdminCategoryForm'], 'vertical'>) => {
    setNotice(null);
    navigation.navigate('AdminCategoryForm', { ...params, vertical });
  };
  const add = (at: AdminCategoryLevel, id: string) =>
    openForm({
      mode: 'add',
      level: at,
      ...(at === 'sub' ? { parentId: id } : at === 'child' ? { subCategoryId: id } : {}),
    });
  const edit = (row: AdminCategoryRow) => openForm({ mode: 'edit', level: row.level, record: row.record });
  const open = (row: AdminCategoryRow) => {
    if (LEVELS[row.level].inside) navigation.push('AdminCategories', { vertical, openId: row._id });
    else edit(row);
  };

  const title = opened?.name ?? 'Categories';
  useEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);
  const canAdd = isAuthorized && loaded && level !== '';
  useHeaderAdd(
    navigation,
    level === 'sub' || level === 'child' ? ADD_LABEL[level] : kind.add,
    canAdd ? () => add(level as AdminCategoryLevel, openId) : null,
  );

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

  const requestDelete = async ({ level, record }: AdminCategoryRow) => {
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

  const handleMenuAction = (action: AdminProductCardActionId) => {
    const row = menuRow;
    setMenuRow(null);
    if (!row) return;
    const inside = LEVELS[row.level].inside;
    if (action === 'view') open(row);
    if (action === 'duplicate' && inside) add(inside, row._id);
    if (action === 'edit') edit(row);
    if (action === 'editVariations' && row.level !== 'parent') {
      setMoveFlow({
        level: row.level,
        id: row._id,
        name: row.name,
        currentContainerId: row.path[row.path.length - 1]._id,
      });
    }
    if (action === 'delete') void requestDelete(row);
  };

  const count = loaded && level ? (searching ? `${shown.length} found` : countText(shown.length, level)) : undefined;
  const placeholder = `Search all ${vertical === 'service' ? 'service' : 'product'} categories`;

  return (
    <>
      <FlatList
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        data={shown}
        keyExtractor={(row) => row._id}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.primary} />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText variant="bodySmall" color="textSecondary">
              {opened
                ? [LEVELS[opened.level].title, pathText(opened)].filter(Boolean).join(' ')
                : openId
                  ? ''
                  : kind.description}
            </AppText>
            {notice ? (
              <View style={styles.notice}>
                <AppText variant="bodySmall" color="success" style={styles.noticeText}>
                  {notice}
                </AppText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close message"
                  onPress={() => setNotice(null)}
                  hitSlop={spacing.md}
                >
                  <Ionicons name="close" size={18} color={colors.textSecondary} />
                </Pressable>
              </View>
            ) : null}
            {openId ? (
              <>
                <OrderListSearchBar
                  value={search}
                  onChangeText={setSearch}
                  placeholder={placeholder}
                  accessibilityLabel="Search categories"
                  style={styles.search}
                />
                {count ? (
                  <AppText variant="bodySmall" color="textSecondary">
                    {count}
                  </AppText>
                ) : null}
              </>
            ) : (
              <ListTop
                search={search}
                onSearch={setSearch}
                placeholder={placeholder}
                searchLabel="Search categories"
                groups={[
                  filterGroup(
                    'Show',
                    VERTICALS.map(({ value, label }) => ({
                      value,
                      label,
                      count: loaded ? categoryRows(lists, value).filter((row) => row.level === 'parent').length : undefined,
                    })),
                    vertical,
                    (next) => {
                      setVertical(next);
                      setSearch('');
                      navigation.setParams({ vertical: next });
                    },
                  ),
                ]}
                count={count}
              />
            )}
            {error ? <ErrorState message={error} onAction={() => void load()} /> : null}
            {loading && !loaded ? SKELETON_ITEMS.map((key) => <AdminCommissionCardSkeleton key={key} />) : null}
          </View>
        }
        ListEmptyComponent={
          loaded ? (
            <EmptyState
              title={searching ? 'No match' : level ? `No ${LEVELS[level].many} yet` : 'Not found'}
              message={
                searching
                  ? 'No category matches your search.'
                  : opened
                    ? `Tap Add to put the first one in ${opened.name}.`
                    : openId
                      ? 'This category no longer exists.'
                      : kind.empty
              }
            />
          ) : null
        }
        renderItem={({ item: row }) => {
          const inside = insideText(row);
          const where = searching ? pathText(row) : '';
          return (
            <ListCard
              title={row.name}
              image={row.image}
              busy={busyId === row._id}
              onPress={() => open(row)}
              onMenuPress={() => setMenuRow(row)}
              end={
                inside ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${row.name}`}
                    onPress={() => open(row)}
                    style={({ pressed }) => [styles.open, pressed && styles.pressed]}
                  >
                    <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
                  </Pressable>
                ) : null
              }
            >
              {where || inside ? <ListText lines={where ? 3 : 1}>{where || inside}</ListText> : null}
              {row.slug ? <ListText>{`/${row.slug}`}</ListText> : null}
            </ListCard>
          );
        }}
      />

      <AdminProductCardActionsMenu
        visible={menuRow !== null}
        productName={menuRow?.name}
        actions={
          menuRow
            ? categoryActions(menuRow).map((action) => ({ ...action, disabled: busyId !== null || deleteBusy }))
            : []
        }
        onClose={() => setMenuRow(null)}
        onSelect={handleMenuAction}
      />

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
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  header: { gap: spacing.md, paddingBottom: spacing.md },
  separator: { height: spacing.md },
  search: { borderColor: colors.borderForm },
  open: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    marginRight: -spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.medium,
    backgroundColor: colors.successBg,
  },
  noticeText: { flex: 1, fontWeight: '600' },
  sheetBody: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
});
