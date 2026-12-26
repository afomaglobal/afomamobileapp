import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, layout, radius, spacing } from '../../../design-system';
import { TextInput } from '../../../components/ui/nativeText';
import { useFieldFocus } from '../../../components/ui/useFieldFocus';

export interface OrderListSearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function OrderListSearchBar({
  value,
  onChangeText,
  placeholder = 'Search orders...',
  accessibilityLabel,
  style,
}: OrderListSearchBarProps) {
  const { focused, focusProps } = useFieldFocus();
  return (
    <View style={[styles.searchWrap, style, focused && styles.searchWrapFocused]}>
      <Ionicons name="search-outline" size={18} color={colors.textMuted} style={styles.searchIcon} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSubtle}
        style={styles.searchInput}
        {...focusProps}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityRole="search"
        accessibilityLabel={accessibilityLabel ?? placeholder}
      />
      {value.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          onPress={() => onChangeText('')}
          style={({ pressed }) => [styles.clearButton, pressed && styles.clearButtonPressed]}
        >
          <Ionicons name="close-circle" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: layout.minTouchTarget,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBackground,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  searchWrapFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.inputActive,
  },
  searchIcon: {
    flexShrink: 0,
  },
  searchInput: {
    flex: 1,
    paddingVertical: spacing.sm,
    color: colors.textPrimary,
    fontSize: 15,
  },
  clearButton: {
    padding: spacing.xs,
  },
  clearButtonPressed: {
    opacity: 0.8,
  },
});
