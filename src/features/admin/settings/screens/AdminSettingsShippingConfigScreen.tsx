import { useCallback, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { ListCard, ListLine, ListText } from '../../../../components/list/ListCard';
import { useHeaderAdd } from '../../../../components/list/ListTop';
import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { AdminProductCardActionsMenu } from '../../product-management/components/AdminProductCardActionsMenu';
import { AdminShippingMatrixModal } from '../components/AdminShippingMatrixModal';
import { AdminShippingTierFormModal } from '../components/AdminShippingTierFormModal';
import { useAdminShippingConfigEditor } from '../hooks/useAdminShippingConfigEditor';
import { formatAdminShippingTierCountries, tierSurcharges } from '../utils/adminShippingConfigMappers';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminSettingsShippingConfig'>;

const RETURN_TO = authReturnTo.adminSettingsShippingConfig();

/** Groups of countries (tiers), and the surcharge from one group to another. Nothing counts until Save Changes. */
export function AdminSettingsShippingConfigScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAdmin(RETURN_TO);
  const {
    configId,
    tiers,
    matrix,
    hasLoaded,
    canAdd,
    isRefreshing,
    isSaving,
    isDirty,
    error,
    saveError,
    canSave,
    upsertTier,
    deleteTier,
    updateSurcharges,
    saveAll,
    refresh,
    clearSaveError,
  } = useAdminShippingConfigEditor({ enabled: isAuthorized });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<number | null>(null); // null: a new one
  const [ratesFrom, setRatesFrom] = useState<string | null>(null);
  const [menuIndex, setMenuIndex] = useState<number | null>(null);

  const openForm = useCallback((index: number | null) => {
    setEditing(index);
    setFormOpen(true);
  }, []);
  useHeaderAdd(navigation, 'Add Tier', isAuthorized && canAdd ? () => openForm(null) : null);

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  const save = async () => {
    if (await saveAll()) Alert.alert('Saved', 'The shipping matrix is saved.');
  };

  const askDelete = (index: number) => {
    const when = tiers.length > 1 || !configId ? 'when you save your changes' : 'right away, because it is the last tier';
    Alert.alert('Delete Tier?', `${tiers[index].tierName} and its surcharges will be removed ${when}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteTier(index) },
    ]);
  };

  return (
    <>
      <FlatList
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        data={tiers}
        extraData={matrix}
        keyExtractor={(tier) => tier.tierName}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText variant="bodySmall" color="textSecondary">
              Tiers are groups of countries. Set a surcharge in CAD for shipping from one tier to another.
            </AppText>
            {isDirty ? (
              <View style={styles.unsaved}>
                <AppText variant="bodyMedium">You have changes that aren’t saved yet.</AppText>
                <AppButton label="Save Changes" loading={isSaving} disabled={!canSave} fullWidth onPress={() => void save()} />
              </View>
            ) : null}
            {saveError ? (
              <ErrorState message={saveError} actionLabel="Dismiss" onAction={clearSaveError} style={styles.error} />
            ) : null}
            {error ? <ErrorState message={error} onAction={() => void refresh()} style={styles.error} /> : null}
            {tiers.length ? (
              <AppText variant="bodySmall" color="textSecondary">
                {`${tiers.length} ${tiers.length === 1 ? 'tier' : 'tiers'}`}
              </AppText>
            ) : null}
            {!hasLoaded ? [1, 2, 3].map((key) => <View key={key} style={styles.skeleton} />) : null}
          </View>
        }
        ListEmptyComponent={
          canAdd ? (
            <EmptyState title="No tiers yet" message="Tap Add for a group of countries, then set its surcharges." />
          ) : null
        }
        renderItem={({ item: tier, index }) => (
          <ListCard
            title={tier.tierName}
            busy={isSaving}
            onPress={() => openForm(index)}
            onMenuPress={() => setMenuIndex(index)}
          >
            <ListLine {...tierSurcharges(tier.tierName, tiers, matrix)} />
            <ListText lines={2}>{formatAdminShippingTierCountries(tier.countires)}</ListText>
          </ListCard>
        )}
      />

      <AdminProductCardActionsMenu
        visible={menuIndex !== null}
        productName={menuIndex === null ? undefined : tiers[menuIndex]?.tierName}
        actions={[
          { id: 'edit', label: 'Edit Tier' },
          { id: 'surcharges', label: 'Edit Surcharges' },
          { id: 'delete', label: 'Delete Tier', destructive: true },
        ]}
        onClose={() => setMenuIndex(null)}
        onSelect={(action) => {
          const index = menuIndex;
          setMenuIndex(null);
          if (index === null) return;
          if (action === 'edit') openForm(index);
          else if (action === 'surcharges') setRatesFrom(tiers[index].tierName);
          else askDelete(index);
        }}
      />

      <AdminShippingTierFormModal
        visible={formOpen}
        initialDraft={editing === null ? null : tiers[editing] ?? null}
        editingIndex={editing}
        existingTiers={tiers}
        onDismiss={() => setFormOpen(false)}
        onSave={upsertTier}
      />

      <AdminShippingMatrixModal
        originTierName={ratesFrom}
        tiers={tiers}
        matrix={matrix}
        onDismiss={() => setRatesFrom(null)}
        onSave={updateSurcharges}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  header: { gap: spacing.md, paddingBottom: spacing.md },
  separator: { height: spacing.md },
  unsaved: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.borderForm,
    backgroundColor: colors.surface,
  },
  error: { alignSelf: 'stretch', marginHorizontal: 0 },
  skeleton: { height: 88, borderRadius: radius.large, backgroundColor: colors.surfaceMuted },
});
