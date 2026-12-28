import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';

const ICON_SIZE = 22;

export interface AccountMenuRowProps {
  label: string;
  onPress: () => void;
  /** Left out for a row inside an open group. */
  icon?: keyof typeof Ionicons.glyphMap;
  /** A group: is it open? Leave out for a row that goes somewhere. */
  expanded?: boolean;
  destructive?: boolean;
  /** The first row of its panel has no line above it. */
  first?: boolean;
}

export function AccountMenuRow({ label, onPress, icon, expanded, destructive = false, first = false }: AccountMenuRowProps) {
  const isGroup = expanded !== undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={isGroup ? { expanded } : undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !first && styles.line, !icon && styles.child, pressed && styles.pressed]}
    >
      {icon ? <Ionicons name={icon} size={ICON_SIZE} color={destructive ? colors.error : colors.primary} /> : null}
      <AppText variant={icon ? 'bodyMedium' : 'body'} style={[styles.label, destructive && styles.destructive]}>
        {label}
      </AppText>
      {destructive ? null : (
        <Ionicons
          name={isGroup ? (expanded ? 'chevron-up' : 'chevron-down') : 'chevron-forward'}
          size={18}
          color={colors.textMuted}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  line: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderStrong,
  },
  // Under the group's words, not its icon.
  child: {
    minHeight: 46,
    paddingLeft: spacing.lg + ICON_SIZE + spacing.md,
    backgroundColor: colors.background,
  },
  pressed: {
    opacity: 0.6,
  },
  label: {
    flex: 1,
    color: colors.textPrimary,
  },
  destructive: {
    color: colors.error,
  },
});
