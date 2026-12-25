import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '../../../design-system';
import type { SellerStackParamList } from '../../../app/navigation/sellerTypes';
import { formatLocalMoney } from '../../../utils/currencyFormat';
import { Columns, Loaded, RowsPanel, SetupPanel } from '../../dashboard/components/DashboardParts';
import { OrdersPanel } from '../../dashboard/components/OrdersPanel';
import { BestSellersPanel, PerformancePanel } from '../../dashboard/components/PerformancePanel';
import { WorkPanel } from '../../dashboard/components/WorkPanel';
import { countText, workCount } from '../../dashboard/dashboardFigures';
import type { SellerOverview, SellerSetupStep } from '../../dashboard/types';
import { useDashboard } from '../../dashboard/useDashboard';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { SellerDashboardHeader } from '../dashboard/components/SellerDashboardHeader';
import { SellerDashboardSetupAlert } from '../dashboard/components/SellerDashboardSetupAlert';
import { SellerSellingStatusBanner } from '../membership/components/SellerSellingStatusBanner';
import { useSellerMembership } from '../membership/hooks/useSellerMembership';
import { sellerDashboardTheme } from '../dashboard/utils/sellerDashboardTheme';
import { useRequireSeller } from '../hooks/useRequireSeller';
import { useSellerProfile } from '../hooks/useSellerProfile';
import {
  getSellerDisplayName,
  isSellerProductCreationAllowed,
} from '../utils/sellerSetupSections';
import { navigateToSellerSetupHub } from '../utils/sellerSetupNavigation';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerDashboard'>;

const DASHBOARD_RETURN_TO = authReturnTo.sellerDashboard();

const plural = (value: number, one: string, many: string) => `${countText(value)} ${value === 1 ? one : many}`;

const moneyRows = ({ currency, waiting, waitingOrders, paid }: SellerOverview['money']) => [
  {
    key: 'waiting',
    label: 'Waiting to be paid to you',
    detail: waitingOrders ? `From ${plural(waitingOrders, 'order', 'orders')}` : undefined,
    value: formatLocalMoney(waiting, currency, 'Not available now'),
  },
  { key: 'paid', label: 'Paid to you so far', value: formatLocalMoney(paid, currency, 'Not available now') },
];

const shopRows = ({ followers, rating, reviews, live, inReview }: SellerOverview['shop']) => [
  { key: 'followers', label: 'Followers', detail: 'They hear about new listings', value: countText(followers) },
  {
    key: 'rating',
    label: 'Rating',
    detail: reviews ? `From ${plural(reviews, 'review', 'reviews')}` : 'No reviews yet',
    value: rating ? `${rating} out of 5` : '–',
  },
  {
    key: 'live',
    label: 'Live listings',
    detail: inReview ? `${countText(inReview)} waiting for approval` : undefined,
    value: countText(live),
  },
];

export function SellerDashboardScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized, sellerId } = useRequireSeller(DASHBOARD_RETURN_TO);
  const { profile } = useSellerProfile(isAuthorized ? sellerId : undefined);
  const { membership } = useSellerMembership(isAuthorized ? sellerId : undefined);
  const { overview, performance, period, setPeriod, isRefreshing, refresh } = useDashboard<SellerOverview>(
    isAuthorized && sellerId ? `/seller-dashboard/seller/${encodeURIComponent(sellerId)}` : null,
  );
  const retry = () => void refresh();
  const setup = overview.data?.setup;

  const setupComplete = isSellerProductCreationAllowed(profile?.profileSetup, profile);
  const shopName = getSellerDisplayName(profile);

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
    navigation.navigate('SellerOrders');
  }, [navigation]);

  const handleOpenEarnings = useCallback(() => {
    navigation.navigate('SellerEarnings');
  }, [navigation]);

  const handleOpenPayoutAccount = useCallback(() => {
    navigation.navigate('SellerSetupSection', { section: 'paymentInfo' });
  }, [navigation]);

  const handleContinueSetup = useCallback(() => {
    navigateToSellerSetupHub(navigation);
  }, [navigation]);

  const handleSetupStep = useCallback(
    (key: SellerSetupStep['key']) => {
      if (key === 'shop') {
        navigateToSellerSetupHub(navigation);
      } else if (key === 'account') {
        handleOpenPayoutAccount();
      } else {
        navigation.navigate('SellerProducts');
      }
    },
    [handleOpenPayoutAccount, navigation],
  );

  const handleOpenWork = useCallback(
    (key: string) => {
      switch (key) {
        case 'bookings':
          navigation.navigate('SellerOrders', { initialFilter: 'appointments' });
          return;
        case 'stock':
          navigation.navigate('SellerProducts', { listingKind: 'products', initialFilter: 'low' });
          return;
        case 'disapproved':
          navigation.navigate('SellerProducts', { initialFilter: 'changes' });
          return;
        case 'account':
          handleOpenPayoutAccount();
          return;
        default:
          navigation.navigate('SellerOrders');
      }
    },
    [handleOpenPayoutAccount, navigation],
  );

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  return (
    <View style={styles.screen}>
      <SellerDashboardHeader
        shopName={shopName}
        alertCount={workCount(overview.data?.work ?? [])}
        onBackPress={handleBack}
        onAlertsPress={handleOpenOrders}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />
        }
      >
        <SellerSellingStatusBanner membership={membership} />
        {!setupComplete && !setup && (overview.data || overview.error) ? <SellerDashboardSetupAlert profile={profile} onContinue={handleContinueSetup} /> : null}

        <Loaded answer={overview} height={300} onRetry={retry}>
          {({ work }) => (
            <>
              {setup ? <SetupPanel setup={setup} onStep={handleSetupStep} /> : null}
              {setup && !work.length ? null : <WorkPanel work={work} onOpen={handleOpenWork} />}
            </>
          )}
        </Loaded>

        {setup ? null : (
          <Loaded answer={performance} height={520} onRetry={retry}>
            {(data) => (
              <Columns>
                <PerformancePanel
                  title="How your shop is doing"
                  data={data}
                  period={period}
                  onPeriod={setPeriod}
                  loading={performance.loading && !isRefreshing}
                />
                <BestSellersPanel data={data} period={period} loading={performance.loading && !isRefreshing} />
              </Columns>
            )}
          </Loaded>
        )}

        {overview.data ? (
          <Columns>
            <OrdersPanel
              orders={overview.data.orders}
              what={(order) => order.items}
              onOrder={(orderId) => navigation.navigate('SellerOrderDetail', { orderId })}
              onViewAll={handleOpenOrders}
            />
            <>
              <RowsPanel
                title="Your money"
                rows={moneyRows(overview.data.money)}
                action={{ label: 'View Earnings', onPress: handleOpenEarnings }}
              />
              <RowsPanel title="Your shop" rows={shopRows(overview.data.shop)} />
            </>
          </Columns>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: sellerDashboardTheme.screenBackground,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
    paddingTop: spacing.md,
  },
});
