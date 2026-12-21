import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import { getErrorMessage } from '../../../../services/api/errors';
import { getProductsByIds, globalProductSearch } from '../../../../services/api/productsApi';
import type { Product } from '../../../../services/types/product';
import { useAuth } from '../../../auth/hooks/useAuth';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { resolveAuthUserId } from '../../../auth/utils/resolveAuthUserId';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { AdminSettingsDetailHero } from '../../settings/components/AdminSettingsDetailHero';
import { loadHomeSetting, saveHomeSetting, type HomeSettingRecord } from '../api/adminHomeContentApi';
import { HomeSaveBar } from '../components/HomeSaveBar';
import { HOME_COLLECTION_CONFIG, parseCollectionIds } from '../utils/homeMediaSpecs';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminHomeCollection'>;

function sellerLabel(product?: Product): string {
  const s = product?.seller;
  if (!s || typeof s !== 'object') return '';
  return s.storeTitle || [s.firstName, (s as { lastName?: string }).lastName].filter(Boolean).join(' ');
}

function ProductLine({
  product,
  index,
  trailing,
}: {
  product?: Product;
  index?: number;
  trailing: React.ReactNode;
}) {
  const image = product?.images?.[0]?.imageUrl;
  return (
    <View style={styles.line}>
      {index != null ? (
        <AppText variant="caption" color="textMuted" style={styles.lineIndex}>
          {index + 1}
        </AppText>
      ) : null}
      <View style={styles.thumb}>
        {image ? <Image source={{ uri: image }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
      </View>
      <View style={styles.lineText}>
        <AppText variant="bodyMedium" numberOfLines={2}>
          {product?.productName || 'Unavailable product'}
        </AppText>
        {product ? (
          sellerLabel(product) ? (
            <AppText variant="caption" color="textSecondary" numberOfLines={1}>
              {sellerLabel(product)}
            </AppText>
          ) : null
        ) : (
          <AppText variant="caption" color="warningText">
            Not live — skipped on the homepage
          </AppText>
        )}
      </View>
      {trailing}
    </View>
  );
}

function IconAction({
  icon,
  label,
  onPress,
  disabled,
  color = colors.textSecondary,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.iconAction, disabled && styles.disabled, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={18} color={color} />
    </Pressable>
  );
}

/**
 * Homepage product rail editor ("Trending Now" / "AFOMA Team Picks"), like the website's: search
 * live products, add, reorder, remove, save the ordered list of product ids.
 */
export function AdminHomeCollectionScreen({ route }: Props) {
  const { type } = route.params;
  const config = HOME_COLLECTION_CONFIG[type];
  const insets = useSafeAreaInsets();
  const { isAuthorized } = useRequireAdmin(authReturnTo.adminHomeCollection(type));
  const { user } = useAuth();
  const createdBy = resolveAuthUserId(user);

  const [record, setRecord] = useState<HomeSettingRecord | null>(null);
  const [ids, setIds] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [products, setProducts] = useState<Record<string, Product>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const searchSeq = useRef(0);

  const remember = useCallback((list: Product[]) => {
    if (!list.length) return;
    setProducts((prev) => {
      const next = { ...prev };
      list.forEach((p) => {
        if (p?._id) next[String(p._id)] = p;
      });
      return next;
    });
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { record: row, content } = await loadHomeSetting(type);
      const list = row ? parseCollectionIds(content) : [];
      setRecord(row);
      setIds(list);
      setSavedIds(list);
      if (list.length) {
        remember(await getProductsByIds(list));
      }
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Could not load this list.'));
    } finally {
      setLoading(false);
    }
  }, [remember, type]);

  useEffect(() => {
    if (isAuthorized) void load();
  }, [isAuthorized, load]);

  // Search live products as the admin types (300 ms pause, 2+ characters), like the website.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSearching(false);
      setSearchError(null);
      return undefined;
    }
    setSearching(true);
    const seq = ++searchSeq.current;
    const timer = setTimeout(async () => {
      try {
        const data = await globalProductSearch(q);
        if (seq !== searchSeq.current) return;
        const list = (data.matchedProducts ?? []).slice(0, 20);
        setResults(list);
        setSearchError(null);
        remember(list);
      } catch (err) {
        if (seq === searchSeq.current) {
          setResults([]);
          setSearchError(getErrorMessage(err, 'Search failed.'));
        }
      } finally {
        if (seq === searchSeq.current) setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, remember]);

  const selected = useMemo(() => new Set(ids), [ids]);
  const dirty = ids.join(',') !== savedIds.join(',');
  const full = ids.length >= config.max;

  const add = (id: string) => {
    if (selected.has(id) || full) return;
    setIds([...ids, id]);
  };
  const remove = (id: string) => setIds(ids.filter((x) => x !== id));
  const move = (index: number, delta: -1 | 1) => {
    const to = index + delta;
    if (to < 0 || to >= ids.length) return;
    const next = [...ids];
    [next[index], next[to]] = [next[to], next[index]];
    setIds(next);
  };

  const save = async () => {
    if (!createdBy) {
      Alert.alert('Please sign in again', 'Your session has ended.');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveHomeSetting(type, record, ids, createdBy);
      if (saved?._id) setRecord(saved);
      setSavedIds(ids);
      Alert.alert('Saved', `${config.title} saved.`);
    } catch (err) {
      Alert.alert('Could not save', getErrorMessage(err, 'Could not save. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      keyboardShouldPersistTaps="handled"
    >
      <AdminSettingsDetailHero
        title={config.title}
        subtitle={`${config.description} Up to ${config.max} products; ${config.emptyNote ?? 'the section is hidden when the list is empty.'}`}
        icon={type === 'home-trending' ? 'trending-up-outline' : type === 'home-banner-picks' ? 'star-outline' : 'ribbon-outline'}
        statusLabel={loading ? undefined : `${ids.length} of ${config.max}`}
      />

      {loadError ? (
        <ErrorState message={loadError} onAction={() => void load()} style={styles.error} />
      ) : loading ? (
        <AppText variant="bodyMedium" color="textSecondary">
          Loading…
        </AppText>
      ) : (
        <>
          <View style={styles.card}>
            <AppText variant="label">
              On the homepage ({ids.length} of {config.max})
            </AppText>
            {ids.length === 0 ? (
              <AppText variant="bodySmall" color="textSecondary">
                No products yet. Search and add products to show them on the homepage.
              </AppText>
            ) : (
              ids.map((id, index) => (
                <ProductLine
                  key={id}
                  product={products[id]}
                  index={index}
                  trailing={
                    <View style={styles.lineActions}>
                      <IconAction icon="arrow-up" label="Move up" onPress={() => move(index, -1)} disabled={index === 0 || saving} />
                      <IconAction
                        icon="arrow-down"
                        label="Move down"
                        onPress={() => move(index, 1)}
                        disabled={index === ids.length - 1 || saving}
                      />
                      <IconAction icon="close" label="Remove" onPress={() => remove(id)} disabled={saving} color={colors.error} />
                    </View>
                  }
                />
              ))
            )}
          </View>

          <View style={styles.card}>
            <AppText variant="label">Add products</AppText>
            <AppInput
              tone="surface"
              value={query}
              onChangeText={setQuery}
              placeholder="Search by product or shop name"
              autoCorrect={false}
              returnKeyType="search"
            />
            <AppText variant="caption" color="textMuted">
              {full
                ? `The list is full (${config.max}). Remove one to add another.`
                : 'Type at least 2 characters. Only approved, live products appear.'}
            </AppText>
            {searching ? (
              <AppText variant="bodySmall" color="textSecondary">
                Searching…
              </AppText>
            ) : searchError ? (
              <AppText variant="bodySmall" color="error">
                {searchError}
              </AppText>
            ) : query.trim().length >= 2 && results.length === 0 ? (
              <AppText variant="bodySmall" color="textSecondary">
                No matching live products.
              </AppText>
            ) : (
              results.map((p) => {
                const id = String(p._id);
                const added = selected.has(id);
                return (
                  <ProductLine
                    key={id}
                    product={p}
                    trailing={
                      added ? (
                        <View style={styles.addedTag}>
                          <Ionicons name="checkmark" size={14} color={colors.success} />
                          <AppText variant="caption" color="success">
                            Added
                          </AppText>
                        </View>
                      ) : (
                        <IconAction
                          icon="add-circle-outline"
                          label={`Add ${p.productName ?? 'product'}`}
                          onPress={() => add(id)}
                          disabled={full || saving}
                          color={colors.primary}
                        />
                      )
                    }
                  />
                );
              })
            )}
          </View>

          <HomeSaveBar
            status={`${ids.length} ${ids.length === 1 ? 'product' : 'products'}`}
            dirty={dirty}
            saving={saving}
            onDiscard={() => setIds(savedIds)}
            onSave={() => void save()}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  error: {
    marginHorizontal: 0,
    alignSelf: 'stretch',
  },
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  lineIndex: {
    width: 18,
    textAlign: 'center',
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: radius.medium,
    overflow: 'hidden',
    backgroundColor: colors.surfaceGrey,
  },
  lineText: {
    flex: 1,
    gap: 2,
  },
  lineActions: {
    flexDirection: 'row',
  },
  iconAction: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.medium,
  },
  disabled: {
    opacity: 0.3,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  addedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: spacing.xs,
  },
});
