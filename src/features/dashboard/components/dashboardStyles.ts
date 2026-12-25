import { StyleSheet } from 'react-native';

import { colors, radius, spacing } from '../../../design-system';

/** Shared by the panels of the admin and seller dashboards. */
export const panelStyles = StyleSheet.create({
  panel: { backgroundColor: colors.surface, borderRadius: radius.large, overflow: 'hidden' },
  head: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm, gap: 2 },
  title: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: colors.textPrimary },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.divider },
  grow: { flex: 1, minWidth: 0 },
  number: { fontVariant: ['tabular-nums'], color: colors.textPrimary, fontWeight: '600' },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.lg },
  linkText: { color: colors.textLink, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
