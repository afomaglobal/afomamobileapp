import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import type { SellerStackParamList } from '../../../app/navigation/sellerTypes';
import type { Product } from '../../../services/types/product';
import { formatLocalMoney } from '../../../utils/currencyFormat';
import { Columns, Loaded, RowsPanel, SetupPanel } from '../../dashboard/components/DashboardParts';
import { OrdersPanel } from '../../dashboard/components/OrdersPanel';
import { PerformancePanel } from '../../dashboard/components/PerformancePanel';
import { RankPanel } from '../../dashboard/components/RankPanel';
import { WorkPanel } from '../../dashboard/components/WorkPanel';
import { countOf, countText, daysOf, periodText, workCount } from '../../dashboard/dashboardFigures';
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
import { navigateToEditProduct } from '../products/utils/sellerProductNavigation';
import { navigateToSellerSetupHub } from '../utils/sellerSetupNavigation';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerDashboard'>;

const DASHBOARD_RETURN_TO = authReturnTo.sellerDashboard();

const moneyRows = ({ currency, waiting, waitingOrders, paid }: SellerOverview['money']) => [
  {
    key: 'waiting',
    label: 'Waiting to be paid to you',
    detail: waitingOrders ? `From ${countOf(waitingOrders, 'order', 'orders')}` : undefined,
    value: formatLocalMoney(waiting, currency, 'Not available now'),
  },
  { key: 'paid', label: 'Paid to you so far', value: formatLocalMoney(paid, currency, 'Not available now') },
];

const shopRows = ({ followers, rating, reviews, live, inReview }: SellerOverview['shop']) => [
  { key: 'followers', label: 'Followers', detail: 'They hear about new listings', value: countText(followers) },
  {
    key: 'rating',
    label: 'Rating',
    detail: reviews ? `From ${countOf(reviews, 'review', 'reviews')}` : 'No reviews yet',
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

  /** A listing's own page, unless it was deleted or can't be edited in the app. */
  const openListing = ({ id, type }: { id: string; type?: string }) =>
    type && type !== 'Downloadable'
      ? () => navigateToEditProduct(navigation, { _id: id, productType: type } as Product)
      : undefined;
  const busy = performance.loading && !isRefreshing;
  const time = periodText(period).now.toLowerCase();
  const interested = overview.data?.interest?.buyers ?? 0;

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
              <>
                <Columns>
                  <PerformancePanel
                    title="How your shop is doing"
                    data={data}
                    period={period}
                    onPeriod={setPeriod}
                    loading={busy}
                    onDay={(key) => navigation.navigate('SellerOrders', daysOf([key]))}
                  />
                  <RankPanel
                    title={`Best sellers, ${time}`}
                    views={[{ key: 'products', label: 'Products', rows: data.rankings?.products ?? data.bestSellers ?? [], onOpen: openListing }]}
                    currency={data.currency}
                    loading={busy}
                  />
                </Columns>
                {data.rankings?.buyers && data.buyers && data.notSelling ? (
                  <Columns>
                    <RankPanel
                      title={`Top buyers, ${time}`}
                      views={[
                        {
                          key: 'buyers',
                          label: 'Buyers',
                          rows: data.rankings.buyers,
                          by: 'orders',
                          onOpen: ({ id, name }) => () =>
                            navigation.navigate('SellerOrders', { buyer: id, buyerName: name, ...daysOf(data.keys) }),
                        },
                      ]}
                      currency={data.currency}
                      loading={busy}
                    >
                      {data.buyers.new + data.buyers.returning ? (
                        <AppText variant="bodySmall" style={styles.foot}>
                          {countOf(data.buyers.new, 'new buyer', 'new buyers')}, and {countText(data.buyers.returning)} who{' '}
                          {data.buyers.returning === 1 ? 'has' : 'have'} bought from you more than once.
                        </AppText>
                      ) : null}
                    </RankPanel>
                    <RowsPanel
                      title={`Not selling, ${time}`}
                      note={
                        data.notSelling.count
                          ? `${countOf(data.notSelling.count, 'live listing', 'live listings')} without a sale${
                              data.notSelling.count > data.notSelling.rows.length ? `. The ${data.notSelling.rows.length} oldest:` : ''
                            }`
                          : undefined
                      }
                      rows={data.notSelling.rows.map((row) => {
                        const onPress = openListing(row);
                        return { key: row.id, label: row.name, detail: row.note, value: onPress ? 'Edit' : '', onPress };
                      })}
                      empty="Nothing here. Listings from the last 7 days are left out."
                    />
                  </Columns>
                ) : null}
              </>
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
              onStage={(initialFilter) => navigation.navigate('SellerOrders', { initialFilter, from: overview.data?.orders.from })}
            />
            <>
              <RowsPanel
                title="Your money"
                rows={moneyRows(overview.data.money)}
                action={{ label: 'View Earnings', onPress: handleOpenEarnings }}
              />
              <RowsPanel
                title="Your shop"
                rows={[
                  ...(interested
                    ? [
                        {
                          key: 'interest',
                          label: 'Buyers interested',
                          detail: 'Have your products in their cart or wishlist',
                          value: countText(interested),
                          onPress: () => navigation.navigate('SellerOffers'),
                        },
                      ]
                    : []),
                  ...shopRows(overview.data.shop),
                ]}
              />
            </>
          </Columns>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  foot: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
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
