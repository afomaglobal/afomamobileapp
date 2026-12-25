import { useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import {
  chartTicks,
  keyText,
  labelledPoints,
  metricText,
  periodText,
  shortNumber,
  type DashboardMetric,
} from '../dashboardFigures';
import type { DashboardPeriod } from '../types';
import { panelStyles } from './dashboardStyles';

const HEIGHT = 190;
const TOP = 8;
const LEFT = 44;
const RIGHT = 10;
const LABEL_WIDTH = 56;
const TIP_WIDTH = 164;

export interface TrendChartProps {
  metric: DashboardMetric;
  keys: string[];
  previousKeys: string[];
  period: DashboardPeriod;
  currency: string;
  /** What a point opens; undefined for nothing. */
  onOpen?: (i: number) => (() => void) | undefined;
}

/** One number over the period next to the period before. Touch it to read a day. */
export function TrendChart({ metric, keys, previousKeys, period, currency, onOpen }: TrendChartProps) {
  const [width, setWidth] = useState(0);
  const [touched, setTouched] = useState<number | null>(null);
  const words = periodText(period);

  const last = keys.length - 1;
  const shown = touched === null ? null : Math.min(touched, last);
  const ticks = chartTicks(Math.max(...metric.current, ...metric.previous), !metric.money);
  const top = ticks[ticks.length - 1];
  const plotWidth = Math.max(0, width - LEFT - RIGHT);
  const x = (i: number) => LEFT + (last > 0 ? (i / last) * plotWidth : 0);
  const y = (value: number) => TOP + (1 - value / top) * HEIGHT;
  const line = (values: number[]) => values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const open = shown === null ? undefined : onOpen?.(shown);
  const text = (value: number) => metricText(value, metric.money, currency);

  const touch = ({ nativeEvent }: GestureResponderEvent) => {
    if (plotWidth && last > 0) {
      setTouched(Math.min(last, Math.max(0, Math.round(((nativeEvent.locationX - LEFT) / plotWidth) * last))));
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={styles.solid} />
          <AppText variant="caption">{words.now}</AppText>
        </View>
        <View style={styles.legendItem}>
          <View style={styles.dashed} />
          <AppText variant="caption">{words.before}</AppText>
        </View>
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${metric.label}. ${words.now}: ${text(metric.total)}. ${words.before}: ${text(metric.before)}.`}
        style={styles.chart}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={touch}
        onResponderMove={touch}
      >
        {/* Touches must report their place in the whole chart, so nothing inside takes them. */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {width ? (
            <Svg width={width} height={HEIGHT + TOP + 6}>
              {ticks.map((tick) => (
                <Line key={tick} x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} stroke={colors.divider} strokeWidth={1} />
              ))}
              <Path d={`${line(metric.current)}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`} fill={colors.background} fillOpacity={0.7} />
              <Path d={line(metric.previous)} stroke={colors.borderForm} strokeWidth={1.5} strokeDasharray="4 4" fill="none" />
              <Path d={line(metric.current)} stroke={colors.primary} strokeWidth={2} strokeLinejoin="round" fill="none" />
              {shown !== null ? (
                <Line x1={x(shown)} x2={x(shown)} y1={TOP} y2={y(0)} stroke={colors.borderForm} strokeWidth={1} />
              ) : null}
              <Circle cx={x(shown ?? last)} cy={y(metric.current[shown ?? last] ?? 0)} r={4} fill={colors.primary} />
            </Svg>
          ) : null}
          {ticks.map((tick) => (
            <AppText key={tick} variant="caption" numberOfLines={1} style={[styles.tick, { top: y(tick) - 8 }]}>
              {shortNumber(tick)}
            </AppText>
          ))}
          {width
            ? labelledPoints(keys.length, plotWidth > 480 ? 7 : 4).map((i) => (
                <AppText
                  key={keys[i]}
                  variant="caption"
                  numberOfLines={1}
                  style={[
                    styles.date,
                    { left: Math.min(width - LABEL_WIDTH - 2, Math.max(LEFT - 2, x(i) - LABEL_WIDTH / 2)) },
                    i === 0 && styles.first,
                    i === last && styles.last,
                  ]}
                >
                  {keyText(keys[i], true)}
                </AppText>
              ))
            : null}
          {shown !== null && width ? (
            <View
              style={[
                styles.tip,
                { left: Math.max(0, x(shown) > width / 2 ? x(shown) - TIP_WIDTH - 10 : Math.min(width - TIP_WIDTH, x(shown) + 10)) },
              ]}
            >
              <AppText variant="caption" color="textInverse">
                {keyText(keys[shown])}
              </AppText>
              <AppText variant="label" color="textInverse">
                {text(metric.current[shown])}
              </AppText>
              {previousKeys[shown] ? (
                <AppText variant="caption" color="textInverse">
                  {keyText(previousKeys[shown])}: {text(metric.previous[shown])}
                </AppText>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
      {open && shown !== null ? (
        <Pressable
          accessibilityRole="button"
          onPress={open}
          style={({ pressed }) => [styles.open, pressed && panelStyles.pressed]}
        >
          <AppText style={panelStyles.linkText}>View Orders, {keyText(keys[shown])}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.lg, gap: spacing.md },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  solid: { width: 18, height: 2, backgroundColor: colors.primary },
  dashed: { width: 18, height: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.borderForm },
  chart: { height: HEIGHT + TOP + 26 },
  tick: { position: 'absolute', left: 0, width: LEFT - 8, textAlign: 'right' },
  date: { position: 'absolute', top: HEIGHT + TOP + 8, width: LABEL_WIDTH, textAlign: 'center' },
  first: { textAlign: 'left' },
  last: { textAlign: 'right' },
  open: { minHeight: 44, justifyContent: 'center' },
  tip: {
    position: 'absolute',
    top: 0,
    width: TIP_WIDTH,
    padding: spacing.sm,
    borderRadius: radius.medium,
    backgroundColor: colors.textPrimary,
  },
});
