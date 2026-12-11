import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import type { AdminCategoryOption } from '../types/adminCategories';

export interface AdminCategoryOptionListProps {
  options: AdminCategoryOption[];
  selectedValue?: string;
  onSelect: (option: AdminCategoryOption) => void;
  emptyMessage?: string;
  /** Show a search box when there are more options than this. */
  searchThreshold?: number;
}

/** Tappable list of categories with an optional search box (used inside sheets). */
export function AdminCategoryOptionList({
  options,
  selectedValue,
  onSelect,
  emptyMessage = 'Nothing to choose from.',
  searchThreshold = 8,
}: AdminCategoryOptionListProps) {
  const [query, setQuery] = useState('');
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  return (
    <View style={styles.wrap}>
      {options.length > searchThreshold ? (
        <AppInput
          value={query}
          tone="surface"
          onChangeText={setQuery}
          placeholder="Search"
          autoCorrect={false}
        />
      ) : null}
      {visible.length === 0 ? (
        <AppText variant="bodySmall" color="textSecondary" style={styles.empty}>
          {options.length === 0 ? emptyMessage : 'No match.'}
        </AppText>
      ) : (
        visible.map((option) => {
          const selected = option.value === selectedValue;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onSelect(option)}
              style={({ pressed }) => [
                styles.row,
                selected && styles.rowSelected,
                pressed && styles.rowPressed,
              ]}
            >
              <AppText variant="bodyMedium" style={styles.label} numberOfLines={2}>
                {option.label}
              </AppText>
              {selected ? (
                <Ionicons name="checkmark" size={18} color={colors.primary} />
              ) : null}
            </Pressable>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
  empty: {
    paddingVertical: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.medium,
    backgroundColor: colors.surfaceWhite,
  },
  rowSelected: {
    backgroundColor: colors.primarySoft,
  },
  rowPressed: {
    opacity: 0.7,
  },
  label: {
    flex: 1,
  },
});
