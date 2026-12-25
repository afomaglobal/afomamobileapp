import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { countOf, metricText, rankedRows } from '../dashboardFigures';
import type { DashboardRankRow } from '../types';
import { Choices } from './Choices';
import { panelStyles } from './dashboardStyles';

export interface RankView {
  key: string;
  label: string;
  rows: DashboardRankRow[];
  /** What is counted; "sold" when left out. */
  by?: 'sold' | 'orders';
  /** What a row opens; undefined for a row that opens nothing. */
  onOpen?: (row: DashboardRankRow) => (() => void) | undefined;
}

export interface RankPanelProps {
  title: string;
  views: RankView[];
  currency: string;
  loading: boolean;
  children?: ReactNode;
}

/** The five best of something, by sales or by number. Rows without an amount are only sorted by number. */
export function RankPanel({ title, views, currency, loading, children }: RankPanelProps) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [sort, setSort] = useState<'amount' | 'count'>('amount');
  const view = views.find((item) => item.key === chosen) ?? views[0];
  const { by = 'sold', onOpen } = view;
  const money = view.rows.some((row) => row.amount != null);
  const field = money && sort === 'amount' ? 'amount' : by;
  const rows = rankedRows(view.rows, field);
  const most = Math.max(1, ...rows.map((row) => row[field] ?? 0));
  const number = (row: DashboardRankRow) =>
    by === 'orders' ? countOf(row.orders ?? 0, 'order', 'orders') : `${metricText(row.sold, false, currency)} sold`;

  return (
    <View style={panelStyles.panel}>
      <View style={panelStyles.head}>
        <AppText accessibilityRole="header" style={panelStyles.title}>
          {title}
        </AppText>
      </View>
      {views.length > 1 || money ? (
        <View style={styles.pick}>
          {views.length > 1 ? (
            <Choices options={views.map(({ key, label }) => ({ value: key, label }))} value={view.key} onChange={setChosen} />
          ) : null}
          {money ? (
            <Choices
              options={[
                { value: 'amount', label: 'Highest Sales' },
                { value: 'count', label: by === 'orders' ? 'Most Orders' : 'Most Sold' },
              ]}
              value={sort}
              onChange={setSort}
            />
          ) : null}
        </View>
      ) : null}
      <View style={[styles.list, loading && styles.loading]}>
        {rows.length ? (
          rows.map((row, i) => {
            const open = onOpen?.(row);
            const amount = row.amount == null ? '' : metricText(row.amount, true, currency);
            const [main, other] = field === 'amount' ? [amount, number(row)] : [number(row), amount];
            return (
              <Pressable
                key={row.id || row.name}
                accessible
                accessibilityRole={open ? 'button' : undefined}
                disabled={!open}
                onPress={open}
                style={({ pressed }) => [styles.item, i > 0 && panelStyles.divider, pressed && panelStyles.pressed]}
              >
                <View style={styles.line}>
                  <AppText
                    variant="bodyMedium"
                    color={open ? 'textLink' : 'textPrimary'}
                    numberOfLines={2}
                    style={panelStyles.grow}
                  >
                    {row.name}
                  </AppText>
                  <AppText style={panelStyles.number}>{main}</AppText>
                </View>
                <View style={styles.track}>
                  <View style={[styles.bar, { width: `${Math.max(2, ((row[field] ?? 0) / most) * 100)}%` }]} />
                </View>
                <AppText variant="bodySmall">{[other, row.note].filter(Boolean).join(', ')}</AppText>
              </Pressable>
            );
          })
        ) : (
          <AppText variant="bodySmall" style={styles.item}>
            No sales in this time. Choose a longer period to look further back.
          </AppText>
        )}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  pick: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.sm, gap: spacing.sm },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  loading: { opacity: 0.5 },
  item: { paddingVertical: spacing.md, gap: 6 },
  line: { flexDirection: 'row', gap: spacing.md },
  track: { height: 5, borderRadius: radius.pill, backgroundColor: colors.divider, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.primary },
});
