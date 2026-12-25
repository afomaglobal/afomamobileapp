import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../../../components/ui/AppText';
import { STORAGE_KEYS } from '../../../../constants/storageKeys';
import { colors, spacing } from '../../../../design-system';
import { Columns, Loaded, RowsPanel } from '../../../dashboard/components/DashboardParts';
import { OrdersPanel } from '../../../dashboard/components/OrdersPanel';
import { PerformancePanel } from '../../../dashboard/components/PerformancePanel';
import { Choices } from '../../../dashboard/components/Choices';
import { RankPanel, type RankView } from '../../../dashboard/components/RankPanel';
import { ShopsToWatchPanel } from '../../../dashboard/components/ShopsToWatchPanel';
import { WorkPanel } from '../../../dashboard/components/WorkPanel';
import { countText, daysOf, overviewInNaira, performanceInNaira, periodText, workCount } from '../../../dashboard/dashboardFigures';
import type { AdminOverview, DashboardPerformance, DashboardRanking } from '../../../dashboard/types';
import { useDashboard } from '../../../dashboard/useDashboard';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { AdminBottomNav, type AdminBottomNavTab } from '../components/AdminBottomNav';
import { AdminDashboardHeader } from '../components/AdminDashboardHeader';
import { adminDashboardTheme } from '../utils/adminDashboardTheme';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminDashboard'>;

const DASHBOARD_RETURN_TO = authReturnTo.adminDashboard();

type ShownCurrency = 'CAD' | 'NGN';

/** CAD or NGN for every amount on the screen, remembered on this phone. */
function useShownCurrency() {
  const [currency, setCurrency] = useState<ShownCurrency>('CAD');
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEYS.adminDashboardCurrency)
      .then((saved) => saved === 'NGN' && setCurrency('NGN'))
      .catch(() => undefined);
  }, []);
  const choose = (value: ShownCurrency) => {
    setCurrency(value);
    AsyncStorage.setItem(STORAGE_KEYS.adminDashboardCurrency, value).catch(() => undefined);
  };
  return [currency, choose] as const;
}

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

  const dashboard = useDashboard<AdminOverview>(isAuthorized ? '/admin-dashboard' : null);
  const { period, setPeriod, isRefreshing, refresh } = dashboard;
  const [currency, setCurrency] = useShownCurrency();
  // Only with full access, and only when there is a rate now.
  const naira = dashboard.performance.data?.rates?.NGN;
  const rate = currency === 'NGN' ? naira : undefined;
  const overview = { ...dashboard.overview, data: dashboard.overview.data && overviewInNaira(dashboard.overview.data, rate) };
  const performance = {
    ...dashboard.performance,
    data: dashboard.performance.data && performanceInNaira(dashboard.performance.data, rate),
  };
  const busy = performance.loading && !isRefreshing;
  const time = periodText(period).now.toLowerCase();

  /** What and who sold most. A server from before these figures only sends the products. */
  const rankViews = ({ rankings, bestSellers, keys }: DashboardPerformance): { best: RankView[]; more: RankView[] } => {
    const days = daysOf(keys);
    const view = (key: DashboardRanking, label: string, more: Partial<RankView> = {}): RankView[] => {
      const rows = rankings?.[key] ?? (key === 'products' ? bestSellers : undefined);
      return rows ? [{ key, label, rows, ...more }] : [];
    };
    return {
      best: [
        ...view('products', 'Products', {
          onOpen: ({ id, type }) =>
            type ? () => navigation.navigate('AdminProductDetail', { productId: id, productType: type }) : undefined,
        }),
        ...view('shops', 'Shops', {
          onOpen: ({ id, name }) => () => navigation.navigate('AdminOrderManagement', { seller: id, sellerName: name, ...days }),
        }),
      ],
      more: [
        ...view('buyers', 'Buyers', {
          by: 'orders',
          onOpen: ({ id, name }) => () => navigation.navigate('AdminOrderManagement', { buyer: id, buyerName: name, ...days }),
        }),
        ...view('affiliates', 'Affiliates', { by: 'orders' }),
        ...view('categories', 'Categories'),
        ...view('countries', 'Countries', { by: 'orders' }),
      ],
    };
  };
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

        {naira ? (
          <View style={styles.currency}>
            <AppText variant="bodySmall" color="textSecondary">
              {rate ? "Amounts in NGN at today's rate" : 'Amounts in CAD'}
            </AppText>
            <View style={styles.currencyChoice}>
              <Choices
                options={[
                  { value: 'CAD', label: 'CAD' },
                  { value: 'NGN', label: 'NGN' },
                ]}
                value={currency}
                onChange={setCurrency}
              />
            </View>
          </View>
        ) : null}

        <Loaded answer={performance} height={520} onRetry={retry}>
          {(data) => {
            const { best, more } = rankViews(data);
            return (
              <Columns>
                <PerformancePanel
                  title="How AFOMA is doing"
                  data={data}
                  period={period}
                  onPeriod={setPeriod}
                  loading={busy}
                  onDay={(key) => navigation.navigate('AdminOrderManagement', daysOf([key]))}
                />
                <>
                  <RankPanel title={`Best sellers, ${time}`} views={best} currency={data.currency} loading={busy} />
                  {more.length ? (
                    <RankPanel title={`Who, what and where, ${time}`} views={more} currency={data.currency} loading={busy} />
                  ) : null}
                </>
              </Columns>
            );
          }}
        </Loaded>

        {overview.data ? (
          <Columns>
            <OrdersPanel
              orders={overview.data.orders}
              what={(order) => `${order.buyer} from ${order.shop}`}
              onOrder={(orderId) => navigation.navigate('AdminOrderDetail', { orderId })}
              onViewAll={handleOpenOrders}
              onStage={(initialFilter) =>
                navigation.navigate('AdminOrderManagement', { initialFilter, from: overview.data?.orders.from })
              }
            />
            <>
              {overview.data.shopsToWatch ? (
                <ShopsToWatchPanel
                  shops={overview.data.shopsToWatch}
                  onOpen={(kind, { id, name }) => {
                    if (kind === 'quiet') {
                      navigation.navigate('AdminSellerDetail', { sellerId: id });
                      return;
                    }
                    navigation.navigate('AdminOrderManagement', {
                      seller: id,
                      sellerName: name,
                      ...(kind === 'cancelled' ? { initialFilter: 'closed', from: overview.data?.orders.from } : {}),
                    });
                  }}
                />
              ) : null}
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
  currency: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  currencyChoice: { width: 140 },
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
