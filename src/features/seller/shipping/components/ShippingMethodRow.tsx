import type { ReactNode } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';

const ICON_SIZE = 40;

export interface ShippingMethodRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  subtitle?: string;
  enabled: boolean;
  disabled?: boolean;
  onToggle: (value: boolean) => void;
  /** Its settings, once it is on. */
  children?: ReactNode;
}

export function ShippingMethodRow({
  icon,
  label,
  subtitle,
  enabled,
  disabled = false,
  onToggle,
  children,
}: ShippingMethodRowProps) {
  return (
    <View style={[styles.box, enabled && styles.boxOn, disabled && styles.boxDisabled]}>
      <View style={styles.row}>
        <View style={styles.iconWrap}>
          <Ionicons name={icon} size={20} color={colors.primary} />
        </View>
        <View style={styles.copy}>
          <AppText variant="bodyMedium" style={styles.label}>
            {label}
          </AppText>
          {subtitle ? (
            <AppText variant="bodySmall" color="textSecondary">
              {subtitle}
            </AppText>
          ) : null}
        </View>
        <Switch
          accessibilityLabel={label}
          value={enabled}
          onValueChange={onToggle}
          disabled={disabled}
          trackColor={{ false: colors.borderForm, true: colors.primary }}
          thumbColor={colors.surfaceWhite}
        />
      </View>
      {children ? <View style={styles.settings}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.borderForm,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
    gap: spacing.md,
  },
  boxOn: { borderColor: colors.primary },
  boxDisabled: { opacity: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconWrap: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  copy: { flex: 1, gap: 2 },
  label: { color: colors.textPrimary, fontWeight: '600' },
  settings: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
});
