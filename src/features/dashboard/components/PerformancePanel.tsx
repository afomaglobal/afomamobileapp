import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { changeText, DASHBOARD_PERIODS, metricsOf, metricText } from '../dashboardFigures';
import type { DashboardPerformance, DashboardPeriod } from '../types';
import { Choices } from './Choices';
import { panelStyles } from './dashboardStyles';
import { TrendChart } from './TrendChart';

export interface PerformancePanelProps {
  title: string;
  data: DashboardPerformance;
  period: DashboardPeriod;
  onPeriod: (period: DashboardPeriod) => void;
  loading: boolean;
  /** Opens the orders of a day or month of the chart. */
  onDay?: (key: string) => void;
}

/** The numbers of a period, each compared with the one before; press one to see it in the chart. */
export function PerformancePanel({ title, data, period, onPeriod, loading, onDay }: PerformancePanelProps) {
  const [chosen, setChosen] = useState<string | null>(null);
  const metrics = metricsOf(data);
  const metric = metrics.find((item) => item.key === chosen) ?? metrics[0];

  return (
    <View style={panelStyles.panel}>
      <View style={styles.head}>
        <AppText accessibilityRole="header" style={panelStyles.title}>
          {title}
        </AppText>
        <Choices options={DASHBOARD_PERIODS} value={period} onChange={onPeriod} />
      </View>
      <View style={loading && styles.loading}>
        <View style={styles.metrics}>
          {metrics.map((item, i) => {
            const change = changeText(item);
            const on = item.key === metric.key;
            const tone = change.tone === 'up' ? colors.success : change.tone === 'down' ? colors.error : colors.textSecondary;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${item.label}: ${metricText(item.total, item.money, data.currency)}, ${change.tone ? `${change.tone} ` : ''}${change.text}`}
                accessibilityHint="Shows it in the chart"
                onPress={() => setChosen(item.key)}
                style={[styles.metric, i % 2 === 1 && styles.metricRight, on && styles.metricOn]}
              >
                <View style={styles.metricName}>
                  <View style={[styles.dot, on && styles.dotOn]} />
                  <AppText variant="bodySmall" color={on ? 'primary' : 'textSecondary'} numberOfLines={1} style={panelStyles.grow}>
                    {item.label}
                  </AppText>
                </View>
                <AppText style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {metricText(item.total, item.money, data.currency)}
                </AppText>
                <View style={styles.change}>
                  {change.tone ? <Ionicons name={change.tone === 'up' ? 'arrow-up' : 'arrow-down'} size={13} color={tone} /> : null}
                  <AppText variant="bodySmall" color={tone}>
                    {change.text}
                  </AppText>
                </View>
              </Pressable>
            );
          })}
        </View>
        <TrendChart
          key={`${metric.key}-${data.keys[0]}-${data.keys.length}`}
          metric={metric}
          keys={data.keys}
          previousKeys={data.previousKeys}
          period={period}
          currency={data.currency}
          // Only where there is something to see.
          onOpen={onDay && ((i) => (data.series.orders.current[i] ? () => onDay(data.keys[i]) : undefined))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { padding: spacing.lg, gap: spacing.md },
  loading: { opacity: 0.5 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', borderBottomWidth: 1, borderBottomColor: colors.divider },
  metric: {
    width: '50%',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: 2,
    borderTopWidth: 1,
    borderColor: colors.divider,
  },
  metricRight: { borderLeftWidth: 1 },
  metricOn: { backgroundColor: colors.background },
  metricName: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderForm },
  dotOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  metricValue: {
    fontSize: 19,
    lineHeight: 26,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    color: colors.textPrimary,
  },
  change: { flexDirection: 'row', alignItems: 'center', gap: 3 },
});
