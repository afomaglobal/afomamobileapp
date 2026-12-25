import type { ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { setupSteps, stepsLeftText } from '../dashboardFigures';
import type { SellerSetupStep } from '../types';
import type { DashboardAnswer } from '../useDashboard';
import { panelStyles } from './dashboardStyles';

/** Children once they are there; the space they need while loading, or what went wrong. */
export function Loaded<T>({
  answer,
  height,
  onRetry,
  children,
}: {
  answer: DashboardAnswer<T>;
  height: number;
  onRetry: () => void;
  children: (data: T) => ReactNode;
}) {
  if (answer.data) {
    return <>{children(answer.data)}</>;
  }
  if (answer.error) {
    return <ErrorState message={answer.error} actionLabel="Try Again" onAction={onRetry} />;
  }
  return <View accessibilityLabel="Loading" style={[panelStyles.panel, { height }]} />;
}

/** One below the other on a phone; the second beside the first on a tablet. */
export function Columns({ children }: { children: [ReactNode, ReactNode] }) {
  const wide = useWindowDimensions().width >= 820;
  return (
    <View style={[styles.columns, wide && styles.columnsWide]}>
      <View style={wide && styles.main}>{children[0]}</View>
      <View style={[styles.side, wide && styles.sideWide]}>{children[1]}</View>
    </View>
  );
}

export interface PanelRow {
  key: string;
  label: string;
  detail?: string;
  value: string;
  onPress?: () => void;
}

export function RowsPanel({
  title,
  note,
  rows,
  empty,
  action,
  choices,
}: {
  title: string;
  note?: string;
  rows: PanelRow[];
  empty?: string;
  action?: { label: string; onPress: () => void };
  /** Buttons that change what the rows are. */
  choices?: ReactNode;
}) {
  return (
    <View style={panelStyles.panel}>
      <View style={panelStyles.head}>
        <AppText accessibilityRole="header" style={panelStyles.title}>
          {title}
        </AppText>
        {choices ? <View style={styles.choices}>{choices}</View> : null}
        {note ? <AppText variant="bodySmall">{note}</AppText> : null}
      </View>
      {rows.map((row, i) => (
        <Pressable
          key={row.key}
          accessible
          accessibilityRole={row.onPress ? 'button' : undefined}
          disabled={!row.onPress}
          onPress={row.onPress}
          style={({ pressed }) => [panelStyles.row, i > 0 && panelStyles.divider, pressed && panelStyles.pressed]}
        >
          <View style={panelStyles.grow}>
            <AppText variant="bodyMedium" color={row.onPress ? 'textLink' : 'textPrimary'}>
              {row.label}
            </AppText>
            {row.detail ? <AppText variant="bodySmall">{row.detail}</AppText> : null}
          </View>
          <AppText style={panelStyles.number}>{row.value}</AppText>
        </Pressable>
      ))}
      {!rows.length && empty ? (
        <AppText variant="bodySmall" style={styles.empty}>
          {empty}
        </AppText>
      ) : null}
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          style={({ pressed }) => [panelStyles.link, panelStyles.divider, pressed && panelStyles.pressed]}
        >
          <AppText style={[panelStyles.linkText, styles.center]}>{action.label}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

/** What a new shop still has to do before it can sell. */
export function SetupPanel({ setup, onStep }: { setup: SellerSetupStep[]; onStep: (key: SellerSetupStep['key']) => void }) {
  return (
    <View style={styles.setup}>
      <AppText variant="h2" accessibilityRole="header" color="textInverse">
        Get your shop ready to sell
      </AppText>
      <AppText variant="bodySmall" color="textInverse">
        {stepsLeftText(setup)} Buyers can find your shop as soon as your first product is approved.
      </AppText>
      {setupSteps(setup).map((step) => (
        <View key={step.key} style={styles.step}>
          <Ionicons
            name={step.done ? 'checkmark-circle' : 'ellipse-outline'}
            size={20}
            color={colors.textInverse}
            accessibilityLabel={step.done ? 'Done' : 'To do'}
          />
          <View style={panelStyles.grow}>
            <AppText style={[styles.stepTitle, step.done && styles.stepDone]}>{step.title}</AppText>
            {step.done ? null : (
              <AppText variant="bodySmall" color="textInverse">
                {step.detail}
              </AppText>
            )}
          </View>
          {step.done ? null : (
            <Pressable
              accessibilityRole="button"
              onPress={() => onStep(step.key)}
              style={({ pressed }) => [styles.stepButton, pressed && panelStyles.pressed]}
            >
              <AppText variant="label">{step.action}</AppText>
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { gap: spacing.lg },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  main: { flex: 5, minWidth: 0 },
  side: { gap: spacing.lg },
  sideWide: { flex: 3, minWidth: 0 },
  empty: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  center: { textAlign: 'center' },
  choices: { paddingVertical: spacing.sm },
  setup: { padding: spacing.lg, gap: spacing.sm, borderRadius: radius.large, backgroundColor: colors.primaryPressed },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.primary,
  },
  stepTitle: { fontWeight: '600', color: colors.textInverse },
  stepDone: { textDecorationLine: 'line-through' },
  stepButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.medium,
    backgroundColor: colors.background,
  },
});
