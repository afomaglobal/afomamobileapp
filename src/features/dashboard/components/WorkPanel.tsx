import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { countText, workDetail, workTitle } from '../dashboardFigures';
import type { DashboardWorkItem } from '../types';

export interface WorkPanelProps {
  work: DashboardWorkItem[];
  /** Opens where the item is dealt with. */
  onOpen: (key: string) => void;
}

/** What waits for this person; late things stand out. */
export function WorkPanel({ work, onOpen }: WorkPanelProps) {
  return (
    <View style={styles.panel}>
      <AppText accessibilityRole="header" style={styles.title}>
        {workTitle(work)}
      </AppText>
      {work.length ? (
        work.map((item) => (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityLabel={`${countText(item.count)} ${item.label}. ${workDetail(item)}`}
            onPress={() => onOpen(item.key)}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <AppText style={styles.count}>{countText(item.count)}</AppText>
            <View style={styles.text}>
              <AppText style={styles.label}>{item.label}</AppText>
              <AppText variant="bodySmall" color={item.late ? 'star' : 'textInverse'}>
                {workDetail(item)}
              </AppText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textInverse} />
          </Pressable>
        ))
      ) : (
        <AppText variant="bodySmall" color="textInverse" style={styles.calm}>
          You&apos;re all caught up.
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: colors.primaryPressed, borderRadius: radius.large, overflow: 'hidden' },
  title: { padding: spacing.lg, paddingBottom: spacing.md, fontWeight: '600', color: colors.textInverse },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.primary,
  },
  pressed: { backgroundColor: colors.primary },
  count: {
    minWidth: 40,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
    color: colors.textInverse,
  },
  text: { flex: 1, minWidth: 0 },
  label: { fontWeight: '600', color: colors.textInverse },
  calm: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
});
