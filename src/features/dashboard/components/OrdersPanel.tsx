import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { AdminProductStatusChip } from '../../admin/product-management/components/AdminProductStatusChip';
import {
  formatSellerDashboardOrderStatus,
  resolveSellerDashboardOrderStatusIcon,
  resolveSellerDashboardOrderStatusTone,
} from '../../seller/utils/sellerDashboardDisplay';
import type { OrderGroup } from '../../orders/utils/orderList';
import { countText, metricText, placedText, stageFilter } from '../dashboardFigures';
import type { DashboardOrder, DashboardOrders } from '../types';
import { panelStyles } from './dashboardStyles';

const STAGE_COLORS: Record<string, string> = {
  Pending: colors.star,
  Processing: colors.borderForm,
  Shipped: colors.primary,
  Delivered: colors.success,
};

export interface OrdersPanelProps {
  orders: DashboardOrders;
  /** What to say about an order below its number. */
  what: (order: DashboardOrder) => string;
  onOrder: (id: string) => void;
  onViewAll: () => void;
  /** Opens the list with this filter, for the same 30 days. */
  onStage: (filter: OrderGroup) => void;
}

export function OrdersPanel({ orders, what, onOrder, onViewAll, onStage }: OrdersPanelProps) {
  const { stages, leftOut, currency, latest } = orders;

  return (
    <View style={panelStyles.panel}>
      <View style={panelStyles.head}>
        <AppText accessibilityRole="header" style={panelStyles.title}>
          Orders, last 30 days
        </AppText>
      </View>
      {latest.length ? (
        <>
          <View style={styles.stages}>
            <View style={styles.track}>
              {stages.map(({ name, count }) =>
                count ? <View key={name} style={{ flex: count, backgroundColor: STAGE_COLORS[name] }} /> : null,
              )}
            </View>
            <View style={styles.names}>
              {stages.map(({ name, count }) => (
                <Pressable
                  key={name}
                  accessible
                  accessibilityRole={count ? 'button' : undefined}
                  disabled={!count}
                  onPress={() => onStage(stageFilter(name))}
                  style={({ pressed }) => [styles.stage, pressed && panelStyles.pressed]}
                >
                  <View style={[styles.dot, { backgroundColor: STAGE_COLORS[name] }]} />
                  <AppText variant="bodySmall" color={count ? 'textLink' : 'textSecondary'} style={panelStyles.grow}>
                    {name}
                  </AppText>
                  <AppText style={panelStyles.number}>{countText(count)}</AppText>
                </Pressable>
              ))}
            </View>
            {leftOut ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => onStage('closed')}
                style={({ pressed }) => [styles.leftOut, pressed && panelStyles.pressed]}
              >
                <AppText variant="bodySmall" color="textLink">
                  {countText(leftOut)} more {leftOut === 1 ? 'was' : 'were'} cancelled or returned.
                </AppText>
              </Pressable>
            ) : null}
          </View>
          {latest.map((order) => (
            <Pressable
              key={order.id}
              accessibilityRole="button"
              onPress={() => onOrder(order.id)}
              style={({ pressed }) => [styles.order, pressed && panelStyles.pressed]}
            >
              <View style={styles.line}>
                <AppText variant="label" numberOfLines={1} style={panelStyles.grow}>
                  {order.number}
                </AppText>
                <AppText style={panelStyles.number}>{metricText(order.amount, true, currency)}</AppText>
              </View>
              <AppText variant="bodySmall" numberOfLines={2}>
                {what(order)}
              </AppText>
              <View style={styles.line}>
                <AppText variant="caption" style={panelStyles.grow}>
                  {placedText(order.createdAt)}
                </AppText>
                <AdminProductStatusChip
                  label={order.status === 'Cancelled' ? 'Cancelled' : formatSellerDashboardOrderStatus(order.status)}
                  icon={resolveSellerDashboardOrderStatusIcon(order.status)}
                  tone={resolveSellerDashboardOrderStatusTone(order.status)}
                />
              </View>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={onViewAll}
            style={({ pressed }) => [panelStyles.link, panelStyles.divider, pressed && panelStyles.pressed]}
          >
            <AppText style={[panelStyles.linkText, styles.center]}>View All Orders</AppText>
          </Pressable>
        </>
      ) : (
        <View style={styles.empty}>
          <AppText variant="label">No orders yet</AppText>
          <AppText variant="bodySmall" style={styles.center}>
            They show here as soon as someone buys.
          </AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stages: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.md },
  track: { flexDirection: 'row', gap: 2, height: 10, borderRadius: radius.small, overflow: 'hidden' },
  names: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '8%', rowGap: 0 },
  stage: { width: '46%', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 9, height: 9, borderRadius: 3 },
  order: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  leftOut: { minHeight: 44, justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  center: { textAlign: 'center' },
  empty: { alignItems: 'center', gap: spacing.xs, padding: spacing.xxl },
});
