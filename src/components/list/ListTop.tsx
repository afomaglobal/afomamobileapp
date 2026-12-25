import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, layout, radius, spacing } from '../../design-system';
import { OrderListSearchBar } from '../../features/orders/components/OrderListSearchBar';
import { AppText } from '../ui/AppText';
import { BottomSheet } from '../ui/BottomSheet';

export interface ListFilterOption {
  value: string;
  label: string;
  count?: number;
  /** The count needs the person's attention: red in the sheet. */
  alert?: boolean;
  /** Words for the red link above the list, e.g. "low or sold out": "2 low or sold out". */
  need?: string;
}

/** One choice; its first option is "everything". */
export interface ListFilterGroup {
  title: string;
  options: ListFilterOption[];
  value: string;
  onChange: (value: string) => void;
}

/** Makes a group from a list's own filter type, so screens keep their exact types. */
export const filterGroup = <T extends string>(
  title: string,
  options: Array<Omit<ListFilterOption, 'value'> & { value: T }>,
  value: T,
  onChange: (value: T) => void,
): ListFilterGroup => ({ title, options, value, onChange: (next) => onChange(next as T) });

/**
 * The top of every list, as on the phone website: search and one filter button on a line, then how many
 * there are. A filter that is on shows as a label with an ✕.
 */
export function ListTop({
  search,
  onSearch,
  placeholder,
  searchLabel,
  groups,
  count,
  children,
}: {
  search: string;
  onSearch: (text: string) => void;
  placeholder: string;
  searchLabel: string;
  groups: ListFilterGroup[];
  /** "9 products"; leave out while loading. */
  count?: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const on = groups.filter((group) => group.value !== group.options[0].value);
  const [first] = groups;
  const need = on.length ? undefined : first.options.find((option) => option.need && option.count);

  return (
    <View style={styles.top}>
      <View style={styles.find}>
        <OrderListSearchBar
          value={search}
          onChangeText={onSearch}
          placeholder={placeholder}
          accessibilityLabel={searchLabel}
          style={styles.search}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={on.length ? `Filter, ${on.length} on` : 'Filter'}
          onPress={() => setOpen(true)}
          style={({ pressed }) => [styles.filter, on.length > 0 && styles.filterOn, pressed && styles.pressed]}
        >
          <Ionicons name="filter" size={20} color={on.length ? colors.textInverse : colors.textPrimary} />
        </Pressable>
      </View>

      {on.length || count || need ? (
        <View style={styles.summary}>
          {on.map((group) => {
            const label = group.options.find((option) => option.value === group.value)?.label ?? group.value;
            return (
              <Pressable
                key={group.title}
                accessibilityRole="button"
                accessibilityLabel={`Remove filter ${label}`}
                onPress={() => group.onChange(group.options[0].value)}
                hitSlop={spacing.xs}
                style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
              >
                <AppText variant="bodySmall" color="textInverse" style={styles.strong}>
                  {label}
                </AppText>
                <Ionicons name="close" size={14} color={colors.textInverse} />
              </Pressable>
            );
          })}
          {count ? (
            <AppText variant="bodySmall" color="textSecondary">
              {count}
            </AppText>
          ) : null}
          {need ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => first.onChange(need.value)}
              hitSlop={spacing.sm}
              style={({ pressed }) => [styles.need, pressed && styles.pressed]}
            >
              <AppText variant="bodySmall" style={styles.needText}>
                {`${need.count} ${need.need}`}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {children}

      <BottomSheet backgroundColor={colors.background} visible={open} title={groups.length > 1 ? 'Filter' : first.title} onClose={() => setOpen(false)}>
        <View style={styles.sheet}>
          {groups.map((group) => (
            <View key={group.title}>
              {groups.length > 1 ? (
                <AppText variant="label" style={styles.groupTitle}>
                  {group.title}
                </AppText>
              ) : null}
              {group.options.map((option) => {
                const chosen = option.value === group.value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: chosen }}
                    onPress={() => {
                      setOpen(false);
                      group.onChange(option.value);
                    }}
                    style={({ pressed }) => [styles.option, chosen && styles.optionOn, pressed && styles.pressed]}
                  >
                    <AppText color={chosen ? 'textLink' : 'textPrimary'} style={[styles.grow, chosen && styles.strong]}>
                      {option.label}
                    </AppText>
                    {option.count == null ? null : (
                      <AppText color="textSecondary" style={option.alert && option.count ? styles.alert : undefined}>
                        {option.count}
                      </AppText>
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </BottomSheet>
    </View>
  );
}

/** "Today" above the first order of that day. */
export function ListDay({ label }: { label: string }) {
  return (
    <AppText variant="label" color="textSecondary" accessibilityRole="header" style={styles.day}>
      {label}
    </AppText>
  );
}

/** "Add" in the title bar, where it can't cover a card. Pass null when nothing can be added. */
export function useHeaderAdd(
  navigation: { setOptions: (options: { headerRight?: () => ReactNode }) => void },
  label: string,
  onAdd: (() => void) | null,
) {
  const addRef = useRef(onAdd);
  addRef.current = onAdd;
  const canAdd = Boolean(onAdd);
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: canAdd
        ? () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={() => addRef.current?.()}
              hitSlop={spacing.xs}
              style={({ pressed }) => [styles.add, pressed && styles.pressed]}
            >
              <AppText variant="button">Add</AppText>
            </Pressable>
          )
        : undefined,
    });
  }, [canAdd, label, navigation]);
}

const styles = StyleSheet.create({
  top: { gap: spacing.sm },
  find: { flexDirection: 'row', gap: spacing.sm },
  search: { flex: 1, borderColor: colors.borderForm },
  filter: {
    width: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.borderForm,
    backgroundColor: colors.inputBackground,
  },
  filterOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  pressed: { opacity: 0.7 },
  summary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, minHeight: 32 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  need: { marginLeft: 'auto' },
  needText: { color: colors.error, fontWeight: '600', textDecorationLine: 'underline' },
  sheet: { gap: spacing.lg, marginHorizontal: -spacing.sm, paddingBottom: spacing.lg },
  groupTitle: { paddingHorizontal: spacing.md, paddingBottom: spacing.xs },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.medium,
  },
  optionOn: { backgroundColor: colors.primarySoft },
  grow: { flex: 1 },
  strong: { fontWeight: '600' },
  alert: { color: colors.error, fontWeight: '600' },
  day: { paddingTop: spacing.xs, paddingBottom: spacing.sm },
  add: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.medium,
    backgroundColor: colors.primary,
  },
});
