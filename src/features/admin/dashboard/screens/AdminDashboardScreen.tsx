import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '../../../../design-system';
import { Columns, Loaded, RowsPanel } from '../../../dashboard/components/DashboardParts';
import { OrdersPanel } from '../../../dashboard/components/OrdersPanel';
import { BestSellersPanel, PerformancePanel } from '../../../dashboard/components/PerformancePanel';
import { WorkPanel } from '../../../dashboard/components/WorkPanel';
import { countText, workCount } from '../../../dashboard/dashboardFigures';
import type { AdminOverview } from '../../../dashboard/types';
import { useDashboard } from '../../../dashboard/useDashboard';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { AdminBottomNav, type AdminBottomNavTab } from '../components/AdminBottomNav';
import { AdminDashboardHeader } from '../components/AdminDashboardHeader';
import { adminDashboardTheme } from '../utils/adminDashboardTheme';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminDashboard'>;

const DASHBOARD_RETURN_TO = authReturnTo.adminDashboard();

export function AdminDashboardScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized, isLoading: authLoading } = useRequireAdmin(DASHBOARD_RETURN_TO);

  const handleBack = useCallback(() => {
    const parent = navigation.getParent();
    if (parent?.canGoBack()) {
      parent.goBack();
      return;
    }

    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  }, [navigation]);

  const handleOpenOrders = useCallback(() => {
    navigation.navigate('AdminOrderManagement');
  }, [navigation]);

  const handleOpenWork = useCallback(
    (key: string) => {
      switch (key) {
        case 'products':
          navigation.navigate('AdminProductManagement', { initialFilter: 'waiting' });
          return;
        case 'sellers':
          navigation.navigate('AdminSellerManagement', { initialFilter: 'waiting' });
          return;
        case 'payouts':
          navigation.navigate('AdminReleasePayouts');
          return;
        default:
          navigation.navigate('AdminOrderManagement', { initialFilter: 'pending' });
      }
    },
    [navigation],
  );

  const handleBottomNav = useCallback(
    (tab: AdminBottomNavTab) => {
      switch (tab) {
        case 'dashboard':
          return;
        case 'orders':
          navigation.navigate('AdminOrderManagement');
          return;
        case 'products':
          navigation.navigate('AdminListingManagement');
          return;
        case 'settings':
          navigation.navigate('AdminSettingsHub');
          return;
        default:
          return;
      }
    },
    [navigation],
  );

  const { overview, performance, period, setPeriod, isRefreshing, refresh } = useDashboard<AdminOverview>(
    isAuthorized ? '/admin-dashboard' : null,
  );
  const retry = () => void refresh();

  const bottomInset = adminDashboardTheme.bottomNavHeight + insets.bottom + spacing.xl;

  if (!authLoading && !isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  return (
    <View style={styles.screen}>
      <AdminDashboardHeader
        alertCount={workCount(overview.data?.work ?? [])}
        onBackPress={handleBack}
        onNotificationsPress={handleOpenOrders}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />
        }
      >
        <Loaded answer={overview} height={300} onRetry={retry}>
          {({ work }) => <WorkPanel work={work} onOpen={handleOpenWork} />}
        </Loaded>

        <Loaded answer={performance} height={520} onRetry={retry}>
          {(data) => (
            <Columns>
              <PerformancePanel
                title="How AFOMA is doing"
                data={data}
                period={period}
                onPeriod={setPeriod}
                loading={performance.loading && !isRefreshing}
              />
              <BestSellersPanel data={data} period={period} loading={performance.loading && !isRefreshing} />
            </Columns>
          )}
        </Loaded>

        {overview.data ? (
          <Columns>
            <OrdersPanel
              orders={overview.data.orders}
              what={(order) => `${order.buyer} from ${order.shop}`}
              onOrder={(orderId) => navigation.navigate('AdminOrderDetail', { orderId })}
              onViewAll={handleOpenOrders}
            />
            <>
              <RowsPanel
                title="Searched for, but not found"
                note="What buyers wanted in the last 30 days that no shop sells yet"
                rows={overview.data.missedSearches.map(({ query, count }) => ({
                  key: query,
                  label: query,
                  value: `${countText(count)} ${count === 1 ? 'search' : 'searches'}`,
                }))}
                empty="Buyers found something for every search."
              />
              <RowsPanel
                title="People"
                rows={overview.data.people.map((group) => ({
                  key: group.key,
                  label: group.label,
                  detail: `${countText(group.joined)} joined in the last 30 days`,
                  value: countText(group.count),
                }))}
              />
            </>
          </Columns>
        ) : null}
      </ScrollView>

      <View style={styles.bottomNavWrap}>
        <AdminBottomNav activeTab="dashboard" onSelect={handleBottomNav} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: adminDashboardTheme.screenBackground,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
    paddingTop: spacing.md,
  },
  bottomNavWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
});
