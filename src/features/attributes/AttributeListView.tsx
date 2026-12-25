import { useCallback, useState, type ReactNode } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '../../components/ecommerce/EmptyState';
import { ErrorState } from '../../components/ecommerce/ErrorState';
import { ListCard } from '../../components/list/ListCard';
import { useHeaderAdd } from '../../components/list/ListTop';
import { AppText } from '../../components/ui/AppText';
import { colors, radius, spacing } from '../../design-system';
import { getErrorMessage } from '../../services/api/errors';
import { AdminProductCardActionsMenu } from '../admin/product-management/components/AdminProductCardActionsMenu';
import { OrderListSearchBar } from '../orders/components/OrderListSearchBar';
import { attributeCount, attributeRows, cleanName, nameProblem, type AttributeRow } from './attributeList';
import { AttributeNameSheet } from './AttributeNameSheet';
import type { AttributesApi } from './attributesApi';

export interface AttributeListViewProps {
  navigation: { setOptions: (options: { headerRight?: () => ReactNode }) => void };
  /** null until it is known whose list this is. */
  api: AttributesApi | null;
  description: string;
  hint: string;
  examples: string;
  /** AFOMA's own names on a seller's list: shown below it, and refused as doubles. */
  loadReserved?: () => Promise<Array<string | null>>;
}

/** The list of attributes: AFOMA's own (admin) or a seller's. Tap one to rename it. */
export function AttributeListView({ navigation, api, description, hint, examples, loadReserved }: AttributeListViewProps) {
  const insets = useSafeAreaInsets();
  const [names, setNames] = useState<Array<string | null> | null>(null); // null until loaded
  const [reserved, setReserved] = useState<string[]>([]);
  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [menuRow, setMenuRow] = useState<AttributeRow | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AttributeRow | null>(null); // null: a new one
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<AttributeRow | null>(null);

  const load = useCallback(async () => {
    if (!api) return;
    try {
      setNames(await api.load());
      setLoadError('');
    } catch (caught) {
      setLoadError(getErrorMessage(caught, 'Could not load the attributes.'));
    }
  }, [api]);

  useFocusEffect(
    useCallback(() => {
      void load();
      // Only a help: the list works without them.
      loadReserved?.().then(
        (list) => setReserved(attributeRows(list).map((row) => row.name)),
        () => undefined,
      );
    }, [load, loadReserved]),
  );

  const all = attributeRows(names ?? []);
  const shown = attributeRows(names ?? [], search);
  const openForm = (row: AttributeRow | null) => {
    setEditing(row);
    setFormError('');
    setFormOpen(true);
  };
  useHeaderAdd(navigation, 'Add Attribute', names ? () => openForm(null) : null);

  const save = async (value: string) => {
    if (!api || saving) return;
    const name = cleanName(value);
    if (editing && name === editing.name) {
      setFormOpen(false);
      return;
    }
    const problem = nameProblem(value, all, reserved, editing);
    if (problem) {
      setFormError(problem);
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        // The place in the list may have moved since it was loaded.
        const index = (await api.load()).indexOf(editing.name);
        if (index < 0) {
          setFormError('Someone changed this attribute. Close this and try again.');
          await load();
          return;
        }
        await api.rename(index, name);
      } else {
        await api.add(name);
      }
      setFormOpen(false);
      await load();
    } catch (caught) {
      setFormError(getErrorMessage(caught, 'Could not save the attribute. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row: AttributeRow) => {
    if (!api) return;
    setDeleting(row);
    try {
      await api.remove(row.name);
      await load();
    } catch (caught) {
      Alert.alert('Not Deleted', getErrorMessage(caught, 'Could not delete the attribute. Please try again.'));
    } finally {
      setDeleting(null);
    }
  };
  const askRemove = (row: AttributeRow) =>
    Alert.alert(
      'Delete Attribute?',
      `“${row.name}” will no longer be offered for new product variations. Products that already use it keep their saved values.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void remove(row) },
      ],
    );

  const searching = search.trim().length > 0;

  return (
    <>
      <FlatList
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        data={shown}
        keyExtractor={(row) => `${row.index}-${row.name}`}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load().finally(() => setRefreshing(false));
            }}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText variant="bodySmall" color="textSecondary">
              {description}
            </AppText>
            <OrderListSearchBar
              value={search}
              onChangeText={setSearch}
              placeholder="Search attributes"
              accessibilityLabel="Search attributes"
              style={styles.search}
            />
            {names ? (
              <AppText variant="bodySmall" color="textSecondary">
                {searching ? `${shown.length} found` : attributeCount(all.length)}
              </AppText>
            ) : null}
            {loadError ? <ErrorState message={loadError} onAction={() => void load()} /> : null}
            {!names && !loadError ? [1, 2, 3].map((key) => <View key={key} style={styles.skeleton} />) : null}
          </View>
        }
        ListEmptyComponent={
          names ? (
            <EmptyState
              title={searching ? 'No match' : 'No attributes yet'}
              message={searching ? 'No attribute matches your search.' : `Tap Add for your first one, like ${examples}.`}
            />
          ) : null
        }
        renderItem={({ item: row }) => (
          <ListCard
            title={row.name}
            busy={deleting?.index === row.index}
            onPress={() => openForm(row)}
            onMenuPress={() => setMenuRow(row)}
          />
        )}
        ListFooterComponent={
          reserved.length ? (
            <View style={styles.reserved}>
              <AppText variant="label" accessibilityRole="header">
                Provided by AFOMA
              </AppText>
              <AppText variant="bodySmall" color="textSecondary">
                Already available on all your products. No need to add them again.
              </AppText>
              <View style={styles.chips}>
                {reserved.map((name) => (
                  <View key={name} style={styles.chip}>
                    <AppText variant="bodySmall">{name}</AppText>
                  </View>
                ))}
              </View>
            </View>
          ) : null
        }
      />

      <AdminProductCardActionsMenu
        visible={menuRow !== null}
        productName={menuRow?.name}
        actions={[
          { id: 'edit', label: 'Rename', disabled: deleting !== null },
          { id: 'delete', label: 'Delete', destructive: true, disabled: deleting !== null },
        ]}
        onClose={() => setMenuRow(null)}
        onSelect={(action) => {
          const row = menuRow;
          setMenuRow(null);
          if (!row) return;
          if (action === 'delete') askRemove(row);
          else openForm(row);
        }}
      />

      <AttributeNameSheet
        visible={formOpen}
        name={editing?.name ?? ''}
        examples={examples}
        hint={hint}
        saving={saving}
        error={formError}
        onClearError={() => setFormError('')}
        onClose={() => setFormOpen(false)}
        onSave={(value) => void save(value)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  header: { gap: spacing.md, paddingBottom: spacing.md },
  separator: { height: spacing.md },
  search: { borderColor: colors.borderForm },
  skeleton: { height: 56, borderRadius: radius.large, backgroundColor: colors.surfaceMuted },
  reserved: { gap: spacing.xs, paddingTop: spacing.xl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingTop: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
});
